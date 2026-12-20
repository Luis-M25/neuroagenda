import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../common/prisma.service';

export async function transaccionAgenda<T>(prisma: PrismaService, trabajo: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  try {
    return await prisma.$transaction(trabajo, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 15000 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2002'].includes(error.code)) {
      throw new ConflictException('La agenda cambió durante la operación. Actualiza la disponibilidad e inténtalo de nuevo.');
    }
    throw error;
  }
}
