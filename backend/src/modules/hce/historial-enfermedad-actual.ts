import { ConflictException, UnauthorizedException } from '@nestjs/common';
import type { ConsultaHCE, Prisma } from '../../generated/prisma/client';
import type { PrismaService } from '../../common/prisma.service';

const CAMBIO_ENFERMEDAD_ACTUAL = 'ENFERMEDAD_ACTUAL';

export async function consultarHistorialEnfermedadActual(prisma: PrismaService, consultaId: string) {
  const versiones = await prisma.consultaVersion.findMany({
    where: { consultaId, motivoCambio: CAMBIO_ENFERMEDAD_ACTUAL },
    orderBy: { version: 'desc' },
    select: { id: true, snapshot: true, createdAt: true },
  });
  return versiones.map(({ id, snapshot, createdAt }) => ({
    id,
    texto: (JSON.parse(snapshot) as { enfermedadActual: string }).enfermedadActual,
    reemplazadaEn: createdAt,
  }));
}

export async function actualizarConsultaConHistorial(
  prisma: PrismaService,
  consulta: Pick<ConsultaHCE, 'id' | 'updatedAt' | 'enfermedadActual'>,
  data: Prisma.ConsultaHCEUpdateManyMutationInput,
  usuarioId?: string,
) {
  const anterior = consulta.enfermedadActual?.trim();
  const actualizaEnfermedad = data.enfermedadActual !== undefined;
  const where = {
    id: consulta.id,
    firmada: false,
    updatedAt: consulta.updatedAt,
    ...(actualizaEnfermedad ? { enfermedadActual: consulta.enfermedadActual } : {}),
  };
  const updatedAt = new Date(Math.max(Date.now(), consulta.updatedAt.getTime() + 1));
  async function actualizar(db: Pick<Prisma.TransactionClient, 'consultaHCE'>) {
    const actualizada = await db.consultaHCE.updateMany({ where, data: { ...data, updatedAt } });
    if (!actualizada.count) throw new ConflictException('La consulta se cerró o cambió. Recárgala antes de editar.');
  }
  if (!actualizaEnfermedad || !anterior || anterior === data.enfermedadActual) return actualizar(prisma);
  if (!usuarioId) throw new UnauthorizedException('No se pudo identificar al autor del cambio');

  await prisma.$transaction(async (tx) => {
    // La actualización bloquea esta consulta antes de calcular la siguiente versión.
    await actualizar(tx);
    const ultima = await tx.consultaVersion.aggregate({ where: { consultaId: consulta.id }, _max: { version: true } });
    await tx.consultaVersion.create({
      data: {
        consultaId: consulta.id,
        version: (ultima._max.version ?? 0) + 1,
        snapshot: JSON.stringify({ enfermedadActual: anterior }),
        motivoCambio: CAMBIO_ENFERMEDAD_ACTUAL,
        usuarioId,
      },
    });
  });
}
