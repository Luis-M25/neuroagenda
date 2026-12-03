import { ConflictException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../common/prisma.service';

export async function emitirRecetaUnica(
  prisma: PrismaService,
  datos: Omit<Prisma.RecetaUncheckedCreateInput, 'numeroReceta'>,
  usuarioId: string,
  generarPdf: (id: string, hash: string, tx: Prisma.TransactionClient) => Promise<string>,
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
      const include = { items: { orderBy: { orden: 'asc' } }, paciente: true, especialista: true } as const;
      const receta = await tx.receta.create({ data: { ...datos, numeroReceta }, include });
      const snapshot = JSON.stringify({
        tipo: 'RECETA_MEDICA', recetaId: receta.id, consultaId, pacienteId, especialistaId,
        numeroReceta, items: receta.items, indicaciones: receta.indicaciones,
      });
      const hashDocumento = createHash('sha256').update(snapshot).digest('hex');
      await tx.firma.create({ data: { consultaId, usuarioId, tipo: 'RECETA', hashDocumento, algoritmoHash: 'sha256' } });
      pdfPath = await generarPdf(receta.id, hashDocumento, tx);
      return tx.receta.update({
        where: { id: receta.id },
        data: { firmada: true, firmadaEn: new Date(), archivoPdfUrl: pdfPath, hashDocumento },
        include,
      });
    }, { isolationLevel: 'ReadCommitted', timeout: 30_000 });
  } catch (error) {
    if (pdfPath) await unlink(pdfPath).catch(() => {});
    throw error;
  }
}
