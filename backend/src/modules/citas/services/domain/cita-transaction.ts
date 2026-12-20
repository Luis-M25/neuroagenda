import { ConflictException } from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client';
import { PrismaService } from '../../../../common/prisma.service';
import { esConflictoDeEscritura, esDuplicado } from '../../../../common/errores-prisma';

export async function transaccionAgenda<T>(prisma: PrismaService, trabajo: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  try {
    return await prisma.$transaction(trabajo, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15000 });
  } catch (error) {
    if (esConflictoDeEscritura(error) || esDuplicado(error)) {
      throw new ConflictException('La agenda cambió durante la operación. Actualice la disponibilidad e inténtelo de nuevo.');
    }
    throw error;
  }
}
