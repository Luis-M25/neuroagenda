import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, unlink } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { PrismaService } from '../../common/prisma.service';
import { depositoExamenesHce } from '../../common/utils/deposito-hce';
import { ExamenesResultadosService, tiposAdjunto, type ArchivoResultadoExamen } from './examenes-resultados.service';
import { assertPuedeDescargarConsulta, bloquearConsultaEditable } from './hce-access.policy';

export const MAX_ARCHIVO_CONSENTIMIENTO = 10 * 1024 * 1024;
const prefijo = 'consentimientos/';
const formatoInvalido = 'Adjunte un archivo PDF, JPG o PNG válido de hasta 10 MB.';
/** Primeros bytes de cada imagen admitida: la extensión y el tipo declarado no bastan. */
const firmas: Record<string, Buffer> = {
  'image/png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  'image/jpeg': Buffer.from([0xff, 0xd8, 0xff]),
};
const publico = {
  id: true, consultaId: true, titulo: true, tipo: true, firmado: true, fechaFirma: true, mimeType: true, createdAt: true,
} as const;

/** Consentimientos con archivo: mismo depósito privado, huella y autorización que los exámenes. */
@Injectable()
export class ConsentimientosArchivoService {
  private readonly bucket = depositoExamenesHce();

  constructor(private readonly prisma: PrismaService, private readonly resultados: ExamenesResultadosService) {}

  async guardar(consultaId: string, usuarioId: string, titulo: string, archivo?: ArchivoResultadoExamen) {
    await assertPuedeDescargarConsulta(this.prisma, consultaId, usuarioId, 'ESPECIALISTA');
    if (!titulo.trim()) throw new BadRequestException('Escriba el nombre del consentimiento.');
    const { checksum, extension } = await this.validar(archivo);
    const nombreArchivo = `${randomUUID()}${extension}`;
    const storageKey = `${prefijo}${nombreArchivo}`;
    const ruta = join(this.bucket, nombreArchivo);
    let escrito = false;
    try {
      const creado = await this.prisma.$transaction(async (tx) => {
        await bloquearConsultaEditable(tx, consultaId);
        const { pacienteId } = await tx.consultaHCE.findUniqueOrThrow({ where: { id: consultaId }, select: { pacienteId: true } });
        await mkdir(this.bucket, { recursive: true, mode: 0o700 });
        const destino = await open(ruta, 'wx', 0o600);
        escrito = true;
        try {
          await destino.writeFile(archivo!.buffer);
          await destino.sync();
        } finally {
          await destino.close();
        }
        return tx.consentimiento.create({
          data: { pacienteId, consultaId, titulo: titulo.trim(), storageKey, checksum, mimeType: archivo!.mimetype },
          select: publico,
        });
      }, { timeout: 15_000 });
      return { ...creado, adjunto: true };
    } catch (error) {
      if (escrito) {
        // Si se perdió la respuesta del commit, conserva un archivo que ya está referenciado.
        const usado = await this.prisma.consentimiento.findFirst({ where: { storageKey }, select: { id: true } })
          .catch(() => undefined);
        if (usado === null) await unlink(ruta).catch(() => undefined);
      }
      throw error;
    }
  }

  async leer(consultaId: string, consentimientoId: string, usuarioId: string, rol: string) {
    await assertPuedeDescargarConsulta(this.prisma, consultaId, usuarioId, rol);
    const fila = await this.prisma.consentimiento.findFirst({
      where: { id: consentimientoId, consultaId }, select: { storageKey: true, checksum: true, mimeType: true },
    });
    const clave = fila?.storageKey?.startsWith(prefijo) ? fila.storageKey.slice(prefijo.length) : '';
    const extension = extname(clave);
    const tipo = tiposAdjunto[extension];
    if (!/^[a-f0-9-]{36}\.[a-z]+$/i.test(clave) || !tipo || tipo !== fila?.mimeType) {
      throw new NotFoundException('Este consentimiento no tiene un archivo disponible.');
    }
    const buffer = await readFile(join(this.bucket, clave)).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') throw new NotFoundException('El archivo adjunto no está disponible.');
      throw error;
    });
    if (this.resultados.sha256(buffer) !== fila.checksum) {
      throw new ConflictException('El archivo del consentimiento no coincide con el original. Verifique el respaldo.');
    }
    return { buffer, tipo, extension };
  }

  private async validar(archivo?: ArchivoResultadoExamen) {
    if (!archivo?.buffer.length) throw new BadRequestException('Adjunte el archivo del consentimiento.');
    const extension = extname(archivo.originalname).toLowerCase();
    if (tiposAdjunto[extension] !== archivo.mimetype || archivo.buffer.length > MAX_ARCHIVO_CONSENTIMIENTO) {
      throw new BadRequestException(formatoInvalido);
    }
    if (archivo.mimetype === 'application/pdf') return { extension, checksum: await this.resultados.validarPdf(archivo) };
    const firma = firmas[archivo.mimetype];
    if (!firma || !archivo.buffer.subarray(0, firma.length).equals(firma)) throw new BadRequestException(formatoInvalido);
    return { extension, checksum: this.resultados.sha256(archivo.buffer) };
  }
}
