import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';

export async function comprobarPasanteAsignable(
  prisma: Pick<Prisma.TransactionClient, 'pasante'>,
  especialistaId: string,
  pasanteId: string,
): Promise<void> {
  const pasante = await prisma.pasante.findFirst({
    where: { id: pasanteId, especialistaId, activo: true, especialista: { tienePasantes: true } },
    select: { id: true },
  });
  if (!pasante) throw new BadRequestException('Seleccione un pasante activo y habilitado para este especialista');
}
