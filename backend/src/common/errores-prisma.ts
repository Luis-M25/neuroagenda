import { Prisma } from '../generated/prisma/client';

/** Forma del error del driver en Prisma 7 (ver `errores-prisma.integration.spec.ts`). */
interface CausaDriver {
  kind?: string;
  constraint?: { fields?: string[]; index?: string };
}

function causaDriver(error: unknown): CausaDriver | undefined {
  const e = error as { name?: string; cause?: CausaDriver; meta?: { driverAdapterError?: { cause?: CausaDriver } } };
  if (e?.name === 'DriverAdapterError') return e.cause;
  return e?.meta?.driverAdapterError?.cause;
}

const codigoPrisma = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError ? error.code : undefined;

/**
 * Dos transacciones chocaron y PostgreSQL anuló una. Prisma 7 entrega sin código
 * los conflictos detectados al confirmar, así que no basta con mirar `P2034`.
 */
export function esConflictoDeEscritura(error: unknown): boolean {
  return codigoPrisma(error) === 'P2034' || causaDriver(error)?.kind === 'TransactionWriteConflict';
}

export function esDuplicado(error: unknown): boolean {
  return codigoPrisma(error) === 'P2002';
}

/** Indica si la restricción única violada incluye `campo`, ya sea por columnas o por nombre de índice. */
export function duplicadoEnCampo(error: unknown, campo: string): boolean {
  if (!esDuplicado(error)) return false;
  const restriccion = causaDriver(error)?.constraint;
  return Boolean(restriccion?.fields?.includes(campo) || restriccion?.index?.split('_').includes(campo));
}
