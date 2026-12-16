import { ConflictException } from '@nestjs/common';
import { unlink } from 'node:fs/promises';
import type { Prisma } from '../../generated/prisma/client';
import type { PrismaService } from '../../common/prisma.service';
import { fechaHoyEc } from '../../common/utils/date-ec.utils';
import { rutaUploads } from '../../common/utils/deposito-hce';
import { guardarVersionFirmada, hashDocumento } from './documento-firmado.version';
import type { RecetaPdfData } from './receta-pdf.builder';

export const referenciaReceta = (id: string) => `RECETA_MEDICA:${id}`;
export const rutaPdfReceta = (id: string) => rutaUploads('hce', `receta-${id}.pdf`);

export async function emitirRecetaUnica(
  prisma: PrismaService,
  datos: Omit<Prisma.RecetaUncheckedCreateInput, 'numeroReceta'>,
  usuarioId: string,
  generarPdf: (id: string, datos: RecetaPdfData) => Promise<string>,
) {
  const { consultaId, especialistaId, pacienteId } = datos;
  let pdfPath: string | undefined;
  try {
    return await prisma.$transaction(async (tx) => {
      // Serializa el consecutivo del especialista y la emisión de la consulta.
      await tx.$queryRaw`SELECT id FROM "Especialista" WHERE id = ${especialistaId} FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM "ConsultaHCE" WHERE id = ${consultaId} FOR UPDATE`;
      const existente = await tx.receta.findFirst({ where: { consultaId, firmada: true }, select: { id: true } });
      if (existente) throw new ConflictException('Ya se emitió una receta para esta cita');

      const max = await tx.receta.aggregate({ where: { especialistaId }, _max: { numeroReceta: true } });
      const numeroReceta = (max._max.numeroReceta ?? 0) + 1;
      const include = {
        items: { orderBy: { orden: 'asc' } },
        paciente: { select: { nombres: true, apellidos: true, genero: true, numeroIdentificacion: true, fechaNacimiento: true } },
        especialista: { select: {
          nombres: true, apellidos: true, primerNombre: true, segundoNombre: true, primerApellido: true,
          segundoApellido: true, telefono: true, especialidad: true, codigoMsp: true,
        } },
      } as const;
      const receta = await tx.receta.create({ data: { ...datos, numeroReceta }, include });
      const contenido: RecetaPdfData = {
        numeroReceta, fecha: fechaHoyEc(receta.fecha), validezDias: receta.validezDias ?? 3,
        estadoEnfermedad: receta.estadoEnfermedad, diagnostico: receta.diagnostico, signosAlarma: receta.signosAlarma,
        recomendacionesNoFarmacologicas: receta.recomendacionesNoFarmacologicas,
        peso: receta.peso, talla: receta.talla, alergias: receta.alergias,
        paciente: { ...receta.paciente, fechaNacimiento: receta.paciente.fechaNacimiento?.toISOString().slice(0, 10) },
        especialista: receta.especialista, items: receta.items,
      };
      const snapshot = JSON.stringify(contenido);
      const hash = hashDocumento(snapshot);
      await guardarVersionFirmada(tx, consultaId, usuarioId, referenciaReceta(receta.id), snapshot);
      await tx.firma.create({ data: { consultaId, usuarioId, tipo: 'RECETA', hashDocumento: hash, algoritmoHash: 'sha256' } });
      pdfPath = await generarPdf(receta.id, { ...contenido, hashDocumento: hash });
      return tx.receta.update({
        where: { id: receta.id },
        data: { firmada: true, firmadaEn: new Date(), archivoPdfUrl: pdfPath, hashDocumento: hash },
        include,
      });
    }, { isolationLevel: 'ReadCommitted', timeout: 30_000 });
  } catch (error) {
    if (pdfPath) {
      const registrada = await prisma.receta.findFirst({ where: { archivoPdfUrl: pdfPath }, select: { id: true } })
        .catch(() => undefined);
      if (registrada === null) await unlink(pdfPath).catch(() => undefined);
    }
    throw error;
  }
}
