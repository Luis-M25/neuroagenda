import type { Prisma } from '../../../../generated/prisma/client';
import { rangoDiasAgenda } from '../../../../common/utils/date-ec.utils';

export async function motivoBloqueoAgenda(db: Prisma.TransactionClient, especialistaId: string, dia: string) {
  const fecha = rangoDiasAgenda(dia);
  const [bloqueado, feriado, grupal] = await Promise.all([
    db.diaBloqueado.findFirst({ where: { fecha, activo: true }, select: { motivo: true } }),
    db.feriado.findFirst({ where: { fecha, activo: true }, select: { nombre: true } }),
    db.bloqueoGrupal.findFirst({
      where: {
        activo: true,
        fechaInicio: { lt: fecha.lt },
        OR: [{ fechaFin: null }, { fechaFin: { gte: fecha.gte } }],
        especialistas: { some: { especialistaId } },
      },
      select: { nombre: true },
    }),
  ]);
  if (bloqueado) return `El día ${dia} está bloqueado: ${bloqueado.motivo}`;
  if (feriado) return `El día ${dia} es feriado: ${feriado.nombre}`;
  if (grupal) return `El especialista tiene un bloqueo activo en esta fecha: ${grupal.nombre}`;
  return null;
}
