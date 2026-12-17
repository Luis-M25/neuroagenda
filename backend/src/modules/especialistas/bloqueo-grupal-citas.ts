import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../../common/prisma.service';
import { fechaHoyEc, rangoDiasAgenda } from '../../common/utils/date-ec.utils';
import type { Prisma } from '../../generated/prisma/client';
import { CONSULTA_CON_CONTENIDO, esBorradorClinico } from '../citas/services/domain/consulta-en-borrador';
import type { ActorCitas } from '../citas/citas-acceso';

const NOMBRE = { select: { nombres: true, apellidos: true } } as const;

// Solo lo que necesitan la lista y el reagendamiento: el filtro de errores lo devuelve tal cual al cliente.
const CITA_PENDIENTE = {
  id: true, fecha: true, horaInicio: true, horaFin: true, duracionMinutos: true, estado: true,
  especialidad: true, especialistaId: true,
  paciente: { select: { nombres: true, apellidos: true, numeroIdentificacion: true } },
  especialista: NOMBRE,
} as const;

/** Días civiles `AAAA-MM-DD` que afecta un bloqueo; sin `hasta`, todos los posteriores a `desde`. */
export interface PeriodoBloqueo {
  desde: string;
  hasta?: string;
}

/**
 * Citas todavía por atender dentro del periodo. Los días ya pasados no cuentan.
 * Sin `especialistaIds` se revisan las de todos (bloqueo del día completo).
 */
export async function citasPendientesDeBloqueo(
  prisma: Pick<PrismaService, 'cita'>, especialistaIds: string[] | undefined, { desde, hasta }: PeriodoBloqueo,
) {
  const hoy = fechaHoyEc();
  const inicio = desde > hoy ? desde : hoy;
  const filas = await prisma.cita.findMany({
    where: {
      ...(especialistaIds ? { especialistaId: { in: especialistaIds } } : {}),
      fecha: hasta ? rangoDiasAgenda(inicio, hasta) : { gte: rangoDiasAgenda(inicio).gte },
      estado: { notIn: ['CANCELADA', 'ATENDIDA', 'NO_ASISTIO', 'REAGENDADA'] },
    },
    select: { ...CITA_PENDIENTE, consultaHCE: { include: CONSULTA_CON_CONTENIDO } },
    orderBy: [{ fecha: 'asc' }, { horaInicio: 'asc' }],
  });
  // El contenido clínico no sale de aquí: solo se indica si hay un borrador.
  return filas.map(({ consultaHCE, ...cita }) => ({ ...cita, consultaEnBorrador: esBorradorClinico(consultaHCE) }));
}

/** Cancelar una cita con la consulta a medias la dejaría sin forma de continuarse. */
export function impedirCancelarBorradores(citas: { consultaEnBorrador: boolean }[]) {
  const borradores = citas.filter((c) => c.consultaEnBorrador).length;
  if (borradores > 0) {
    throw new BadRequestException(
      `${borradores} cita(s) tienen una consulta en borrador: reagéndelas con el mismo especialista o pida que la firme`,
    );
  }
}

/** Cancelar citas al suspender o bloquear exige el mismo permiso que cancelarlas una a una. */
export function exigirPermisoCancelar(cancelarCitas: boolean | undefined, user: ActorCitas) {
  if (cancelarCitas && user.rol !== 'ADMIN' && !user.permisos?.includes('cancelar_cita')) {
    throw new ForbiddenException('Sin permiso para cancelar citas');
  }
}

export function errorCitasPendientes(citas: unknown[]) {
  return new BadRequestException({
    message: `Hay ${citas.length} cita(s) pendiente(s) en las fechas afectadas: cancélelas o reagéndelas primero`,
    citas,
    codigo: 'CITAS_PENDIENTES',
  });
}

/**
 * Regla común a toda suspensión o bloqueo: no puede quedar ninguna cita por atender en el periodo.
 * Con `cancelarCitas` y un motivo las cancela en la misma transacción; si no, rechaza con la lista.
 * Devuelve los ids cancelados.
 */
export async function exigirSinCitasPendientes(
  tx: Prisma.TransactionClient,
  especialistaIds: string[] | undefined,
  periodo: PeriodoBloqueo,
  { cancelarCitas, motivo, campoMotivo, origen }: {
    cancelarCitas?: boolean; motivo?: string; campoMotivo: string; origen?: string;
  },
): Promise<string[]> {
  const citas = await citasPendientesDeBloqueo(tx, especialistaIds, periodo);
  if (citas.length === 0) return [];
  if (!cancelarCitas) throw errorCitasPendientes(citas);
  const texto = motivo?.trim();
  if (!texto) {
    throw new BadRequestException({ message: 'El motivo es obligatorio para cancelar las citas', field: campoMotivo });
  }
  impedirCancelarBorradores(citas);
  const ids = citas.map((c) => c.id);
  await cancelarCitasPorBloqueo(tx, ids, texto, origen);
  return ids;
}

/** Cancela las citas de un bloqueo y libera su horario; el bloqueo ya impide agendar en esos días. */
export function cancelarCitasPorBloqueo(
  tx: Prisma.TransactionClient, ids: string[], motivo: string, origen = 'Bloqueo de especialistas',
) {
  return tx.cita.updateMany({
    where: { id: { in: ids } },
    data: {
      estado: 'CANCELADA',
      canceladaPor: 'SISTEMA',
      motivoCancelacion: `${origen}: ${motivo}`,
      fechaCancelacion: new Date(),
      slotLiberado: true,
    },
  });
}
