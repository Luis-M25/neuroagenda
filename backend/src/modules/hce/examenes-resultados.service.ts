import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, readFile, unlink } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { PDFDocument } from '@cantoo/pdf-lib';
import { PrismaService } from '../../common/prisma.service';
import { depositoExamenesHce } from '../../common/utils/deposito-hce';
import { assertPuedeDescargarConsulta, bloquearConsultaEditable } from './hce-access.policy';
import { registrarCambioHce } from './trazabilidad-registro-hce';

// Margen para texto UTF-8 y multipart bajo el límite de 1 MiB del proxy.
export const MAX_PDF_EXAMEN = 950 * 1024;
export type ArchivoResultadoExamen = { originalname: string; mimetype: string; buffer: Buffer };
const prefijo = 'resultados-examenes/';
const prefijoHistorico = '/uploads/examenes/';
export const tiposAdjunto: Record<string, string> = {
  '.pdf': 'application/pdf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.tif': 'image/tiff', '.tiff': 'image/tiff', '.dico': 'application/dicom', '.dicom': 'application/dicom', '.dcm': 'application/dicom',
};

@Injectable()
export class ExamenesResultadosService {
  private readonly bucket = depositoExamenesHce();

  constructor(private readonly prisma: PrismaService) {}

  async guardarAdjunto(consultaId: string, usuarioId: string, datos: {
    pacienteId: string; nombre: string; resultados?: string; fechaResultado?: string; fase?: string;
  }, archivo?: ArchivoResultadoExamen) {
    await assertPuedeDescargarConsulta(this.prisma, consultaId, usuarioId, 'ESPECIALISTA');
    if (!archivo?.buffer.length) throw new BadRequestException('Adjunta el archivo del examen');
    const extension = extname(archivo.originalname).toLowerCase();
    if (tiposAdjunto[extension] !== archivo.mimetype) throw new BadRequestException('Tipo de archivo no permitido');
    const checksum = archivo.mimetype === 'application/pdf' ? await this.validarPdf(archivo) : this.sha256(archivo.buffer);
    const directorio = this.bucket;
    const nombreArchivo = `${randomUUID()}${extension}`;
    const ruta = join(directorio, nombreArchivo);
    const storageKey = `${prefijo}${nombreArchivo}`;
    let creado = false;
    try {
      return await this.prisma.$transaction(async (tx) => {
        await bloquearConsultaEditable(tx, consultaId);
        const consulta = await tx.consultaHCE.findUniqueOrThrow({ where: { id: consultaId }, select: { pacienteId: true } });
        if (consulta.pacienteId !== datos.pacienteId) throw new BadRequestException('El paciente no corresponde a la consulta');
        await mkdir(directorio, { recursive: true, mode: 0o700 });
        const destino = await open(ruta, 'wx', 0o600);
        creado = true;
        try {
          await destino.writeFile(archivo.buffer);
          await destino.sync();
        } finally {
          await destino.close();
        }
        const examen = await tx.examenComplementario.create({ data: {
          pacienteId: consulta.pacienteId, consultaId, nombre: datos.nombre.trim(), resultado: datos.resultados,
          archivoUrl: null, storageKey, checksum, mimeType: archivo.mimetype, fase: datos.fase,
          tipo: 'EXAMEN', fecha: datos.fechaResultado ? new Date(datos.fechaResultado) : new Date(),
        } });
        await registrarCambioHce(tx, 'ExamenComplementario', examen, usuarioId);
        return examen;
      }, { timeout: 15_000 });
    } catch (error) {
      if (creado) {
        const registrado = await this.prisma.examenComplementario.findFirst({ where: { storageKey }, select: { id: true } })
          .catch(() => undefined);
        if (registrado === null) await unlink(ruta).catch(() => undefined);
      }
      throw error;
    }
  }

  async guardar(consultaId: string, usuarioId: string, dto: { id: string; nombre: string; resultado: string }, archivo?: ArchivoResultadoExamen) {
    const nombre = dto.nombre.trim();
    const resultado = dto.resultado.trim();
    if (!nombre || !resultado) throw new BadRequestException('El nombre y los resultados son obligatorios.');
    await assertPuedeDescargarConsulta(this.prisma, consultaId, usuarioId, 'ESPECIALISTA');
    const checksum = archivo ? await this.validarPdf(archivo) : null;
    const archivoId = archivo ? `${randomUUID()}.pdf` : null;
    const storageKey = archivoId ? `${prefijo}${archivoId}` : null;
    let escrito = false;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existente = await tx.examenComplementario.findUnique({ where: { id: dto.id } });
        if (existente) return this.verificarReintento(existente, consultaId, nombre, resultado, checksum);
        await bloquearConsultaEditable(tx, consultaId);
        const concurrente = await tx.examenComplementario.findUnique({ where: { id: dto.id } });
        if (concurrente) return this.verificarReintento(concurrente, consultaId, nombre, resultado, checksum);
        const consulta = await tx.consultaHCE.findUniqueOrThrow({ where: { id: consultaId }, select: { pacienteId: true } });
        if (archivo && archivoId) {
          await mkdir(this.bucket, { recursive: true, mode: 0o700 });
          const destino = await open(join(this.bucket, archivoId), 'wx', 0o600);
          escrito = true;
          try {
            await destino.writeFile(archivo.buffer);
            await destino.sync();
          } finally {
            await destino.close();
          }
        }
        const examen = await tx.examenComplementario.create({
          data: {
            id: dto.id, consultaId, pacienteId: consulta.pacienteId, nombre, resultado, tipo: 'LAB',
            storageKey, checksum, mimeType: archivo ? 'application/pdf' : null,
          },
        });
        await registrarCambioHce(tx, 'ExamenComplementario', examen, usuarioId);
        return examen;
      }, { timeout: 15_000 });
    } catch (error) {
      if (escrito && archivoId) {
        // Si se perdió la respuesta del commit, conserva un PDF que ya está referenciado.
        const usado = await this.prisma.examenComplementario.findFirst({ where: { storageKey }, select: { id: true } })
          .catch(() => undefined);
        if (usado === null) await unlink(join(this.bucket, archivoId)).catch(() => undefined);
      }
      throw error;
    }
  }

  async descargar(consultaId: string, examenId: string, usuarioId: string, rol: string) {
    return (await this.leerAdjunto(consultaId, examenId, usuarioId, rol, true)).buffer;
  }

  async leerAdjunto(consultaId: string, examenId: string, usuarioId: string, rol: string, soloPdf = false) {
    await assertPuedeDescargarConsulta(this.prisma, consultaId, usuarioId, rol);
    const examen = await this.prisma.examenComplementario.findFirst({
      where: { id: examenId, consultaId },
      select: { storageKey: true, archivoUrl: true, checksum: true, mimeType: true },
    });
    if (!examen) throw new NotFoundException('Este examen no tiene un adjunto disponible.');
    const privado = examen.storageKey?.startsWith(prefijo) ? examen.storageKey.slice(prefijo.length) : null;
    const clave = privado ?? (examen.archivoUrl?.startsWith(prefijoHistorico) ? examen.archivoUrl.slice(prefijoHistorico.length) : '');
    const extension = extname(clave).toLowerCase();
    const tipo = tiposAdjunto[extension];
    if (!/^[a-f0-9-]{36}\.[a-z0-9]+$/i.test(clave) || !tipo
      || (examen.mimeType && examen.mimeType !== tipo) || (soloPdf && tipo !== 'application/pdf')) {
      throw new NotFoundException('Este examen no tiene un adjunto disponible.');
    }
    const directorio = privado ? this.bucket : join(process.cwd(), 'uploads', 'examenes');
    try {
      const buffer = await readFile(join(directorio, clave));
      if (examen.checksum && this.sha256(buffer) !== examen.checksum) {
        throw new ConflictException('El archivo del examen no coincide con el original. Verifique el respaldo.');
      }
      return { buffer, tipo, extension };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw new NotFoundException('El archivo adjunto no está disponible.');
      throw error;
    }
  }

  private async validarPdf(archivo: ArchivoResultadoExamen) {
    if (archivo.mimetype !== 'application/pdf' || !/\.pdf$/i.test(archivo.originalname) ||
      archivo.buffer.length > MAX_PDF_EXAMEN || archivo.buffer.subarray(0, 5).toString() !== '%PDF-') {
      throw new BadRequestException('Adjunta un PDF válido de hasta 950 KB.');
    }
    try {
      const pdf = await PDFDocument.load(archivo.buffer, { throwOnInvalidObject: true });
      if (!pdf.getPageCount()) throw new Error('PDF sin páginas');
    } catch {
      throw new BadRequestException('El archivo debe ser un PDF legible y sin contraseña.');
    }
    return this.sha256(archivo.buffer);
  }

  private sha256(buffer: Buffer) {
    return createHash('sha256').update(buffer).digest('hex');
  }

  private verificarReintento<T extends { consultaId: string | null; nombre: string; resultado: string | null; checksum: string | null }>(
    examen: T, consultaId: string, nombre: string, resultado: string, checksum: string | null,
  ) {
    if (examen.consultaId !== consultaId || examen.nombre !== nombre || examen.resultado !== resultado || examen.checksum !== checksum) {
      throw new ConflictException('El examen ya se guardó con otros datos. Vuelva a cargar la consulta.');
    }
    return examen;
  }
}
