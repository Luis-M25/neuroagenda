import { ForbiddenException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import { fechaHoyEc, rangoDiasAgenda } from '../../common/utils/date-ec.utils';
import { identidadPaciente } from '../../common/utils/busqueda-paciente';

export type ActorCitas = { sub: string; rol: string; permisos?: string[] };

export function alcanceCitas(actor: ActorCitas): Prisma.CitaWhereInput {
  if (actor?.sub) {
    switch (actor.rol) {
      case 'ADMIN':
      case 'ADMISION_PRINCIPAL':
      case 'ADMISION':
        return {};
      case 'ESPECIALISTA':
        return { especialista: { usuarioId: actor.sub } };
      case 'ENFERMERO':
      case 'PORTERO':
        return { fecha: rangoDiasAgenda(fechaHoyEc()) };
    }
  }
  throw new ForbiddenException('Sin permiso para consultar estas citas');
}

export const citaOperativa = {
  id: true, especialistaId: true, pacienteId: true, fecha: true, horaInicio: true, horaFin: true,
  estado: true, lugar: true, duracionMinutos: true, especialidad: true,
  paciente: { select: identidadPaciente },
  especialista: { select: { id: true, nombres: true, apellidos: true, especialidad: true, sede: true, consultorioPredeterminado: true } },
} satisfies Prisma.CitaSelect;

export function soloDatosOperativos(actor: ActorCitas) {
  return actor.rol === 'PORTERO' || actor.rol === 'ENFERMERO';
}
