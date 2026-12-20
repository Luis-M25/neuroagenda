import { ConflictException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import { createHash } from 'node:crypto';

export function hashDocumento(snapshot: string): string {
  return createHash('sha256').update(snapshot).digest('hex');
}

export function faltaPdfOriginal() {
  return new ConflictException({
    code: 'PDF_ORIGINAL_FALTANTE',
    message: 'No hay una copia del contenido firmado. Recupere el PDF original del respaldo clínico.',
  });
}

// Quien registra debe mantener bloqueada la ConsultaHCE hasta confirmar su transacción.
export async function guardarVersionFirmada(
  tx: Prisma.TransactionClient, consultaId: string, usuarioId: string, motivoCambio: string, snapshot: string,
) {
  const { _max } = await tx.consultaVersion.aggregate({ where: { consultaId }, _max: { version: true } });
  await tx.consultaVersion.create({
    data: { consultaId, usuarioId, motivoCambio, snapshot, version: (_max.version ?? 0) + 1 },
  });
}

export function buscarVersionFirmada(db: Prisma.TransactionClient, consultaId: string, motivoCambio: string) {
  return db.consultaVersion.findFirst({
    where: { consultaId, motivoCambio }, orderBy: { version: 'desc' }, select: { snapshot: true },
  });
}

export async function verificarVersionFirmada<T>(
  db: Prisma.TransactionClient, documento: { consultaId: string; hashDocumento: string | null }, referencia: string, tipo: string,
): Promise<T> {
  const version = await buscarVersionFirmada(db, documento.consultaId, referencia);
  if (!version) throw faltaPdfOriginal();
  const hash = hashDocumento(version.snapshot);
  const firma = await db.firma.findFirst({ where: { consultaId: documento.consultaId, tipo, hashDocumento: hash }, select: { id: true } });
  if (hash !== documento.hashDocumento || !firma) {
    throw new ConflictException('La copia del documento no coincide con la firma registrada');
  }
  return JSON.parse(version.snapshot) as T;
}
