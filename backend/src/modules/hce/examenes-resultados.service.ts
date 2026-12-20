import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, open, readFile, unlink } from 'node:fs/promises';
import { homedir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { PrismaService } from '../../common/prisma.service';
import { assertPuedeDescargarConsulta, bloquearConsultaEditable } from './hce-access.policy';
import { registrarCambioHce } from './trazabilidad-registro-hce';

// Margen para texto UTF-8 y multipart bajo el límite de 1 MiB del proxy.
export const MAX_PDF_EXAMEN = 950 * 1024;
export type ArchivoResultadoExamen = { originalname: string; mimetype: string; buffer: Buffer };
const prefijo = 'resultados-examenes/';

@Injectable()
export class ExamenesResultadosService {
  private readonly bucket = resolve(process.env.HCE_EXAMENES_BUCKET_DIR ||
    join(homedir(), '.local', 'share', 'neuroagenda', 'buckets', 'hce-examenes'));

  constructor(private readonly prisma: PrismaService) {}

  async guardarAdjunto(consultaId: string, usuarioId: string, datos: {
    pacienteId: string; nombre: string; resultados?: string; fechaResultado?: string; fase?: string;
  }, archivo?: ArchivoResultadoExamen) {
    await assertPuedeDescargarConsulta(this.prisma, consultaId, usuarioId, 'ESPECIALISTA');
    if (!archivo?.buffer.length) throw new BadRequestException('Adjunta el archivo del examen');
    const checksum = archivo.mimetype === 'application/pdf' ? await this.validarPdf(archivo) : null;
    const directorio = checksum ? this.bucket : join(process.cwd(), 'uploads', 'examenes');
    const nombreArchivo = `${randomUUID()}${extname(archivo.originalname).toLowerCase()}`;
    const ruta = join(directorio, nombreArchivo);
    const storageKey = checksum ? `${prefijo}${nombreArchivo}` : null;
    const archivoUrl = checksum ? null : `/uploads/examenes/${nombreArchivo}`;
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
          archivoUrl, storageKey, checksum, mimeType: archivo.mimetype, fase: datos.fase,
          tipo: 'EXAMEN', fecha: datos.fechaResultado ? new Date(datos.fechaResultado) : new Date(),
        } });
        await registrarCambioHce(tx, 'ExamenComplementario', examen, usuarioId);
        return examen;
      }, { timeout: 15_000 });
    } catch (error) {
      if (creado) {
        const where = storageKey ? { storageKey } : { archivoUrl };
        const registrado = await this.prisma.examenComplementario.findFirst({ where, select: { id: true } })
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
    await assertPuedeDescargarConsulta(this.prisma, consultaId, usuarioId, rol);
    const examen = await this.prisma.examenComplementario.findFirst({
      where: { id: examenId, consultaId, mimeType: 'application/pdf' },
      select: { storageKey: true },
    });
    const clave = examen?.storageKey?.slice(prefijo.length);
    if (!examen?.storageKey?.startsWith(prefijo) || !clave || !/^[a-f0-9-]{36}\.pdf$/.test(clave)) {
      throw new NotFoundException('Este examen no tiene un PDF adjunto.');
    }
    try {
      return await readFile(join(this.bucket, clave));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw new NotFoundException('El PDF adjunto no está disponible.');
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
    return createHash('sha256').update(archivo.buffer).digest('hex');
  }

  private verificarReintento<T extends { consultaId: string | null; nombre: string; resultado: string | null; checksum: string | null }>(
    examen: T, consultaId: string, nombre: string, resultado: string, checksum: string | null,
  ) {
    if (examen.consultaId !== consultaId || examen.nombre !== nombre || examen.resultado !== resultado || examen.checksum !== checksum) {
      throw new ConflictException('El examen ya se guardó con otros datos. Vuelve a cargar la consulta.');
    }
    return examen;
  }
}
