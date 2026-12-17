import type { PrismaService } from '../../common/prisma.service';
import { rangoDiasAgenda } from '../../common/utils/date-ec.utils';
import type { Prisma } from '../../generated/prisma/client';

const NOMBRE = { select: { nombres: true, apellidos: true } } as const;

/** Citas todavía por atender que quedarían dentro de un bloqueo de especialistas. */
export function citasPendientesDeBloqueo(
  prisma: Pick<PrismaService, 'cita'>, especialistaIds: string[], fechaInicio: string, fechaFin = fechaInicio,
) {
  return prisma.cita.findMany({
    where: {
      especialistaId: { in: especialistaIds },
      fecha: rangoDiasAgenda(fechaInicio, fechaFin),
      estado: { notIn: ['CANCELADA', 'ATENDIDA', 'NO_ASISTIO', 'REAGENDADA'] },
    },
    // Solo lo necesario para mostrar la lista: el filtro de errores la devuelve tal cual al cliente.
    select: { id: true, fecha: true, horaInicio: true, horaFin: true, estado: true, paciente: NOMBRE, especialista: NOMBRE },
    orderBy: [{ fecha: 'asc' }, { horaInicio: 'asc' }],
  });
}

/** Cancela las citas de un bloqueo y libera su horario; el bloqueo ya impide agendar en esos días. */
export function cancelarCitasPorBloqueo(tx: Prisma.TransactionClient, ids: string[], motivo: string) {
  return tx.cita.updateMany({
    where: { id: { in: ids } },
    data: {
      estado: 'CANCELADA',
      canceladaPor: 'SISTEMA',
      motivoCancelacion: `Bloqueo de especialistas: ${motivo}`,
      fechaCancelacion: new Date(),
      slotLiberado: true,
    },
  });
}
