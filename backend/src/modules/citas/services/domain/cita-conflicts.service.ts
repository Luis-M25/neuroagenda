import { Injectable, ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client';
import { PrismaService } from '../../../../common/prisma.service';
import { hasOverlap, timeToMinutes } from '../../../../common/utils/time.utils';
import { rangoDiasAgenda } from '../../../../common/utils/date-ec.utils';
import { motivoBloqueoAgenda } from './cita-bloqueo-dia';

@Injectable()
export class CitaConflictsService {
  constructor(private prisma: PrismaService) {}

  async validarConflictos(
    especialistaId: string,
    pacienteId: string,
    fecha: string,
    horaInicio: string,
    horaFin: string,
    excludeCitaId?: string,
    tx?: Prisma.TransactionClient,
    atendidaPorId?: string,
  ) {
    const prismaTx = tx || this.prisma;
    const rango = rangoDiasAgenda(fecha);
    const bloqueo = await motivoBloqueoAgenda(prismaTx, especialistaId, fecha);
    if (bloqueo) throw new BadRequestException(bloqueo);

    const esp = await prismaTx.especialista.findUnique({ where: { id: especialistaId } });
    if (!esp) throw new NotFoundException('Especialista no encontrado');
    if (esp.estado === 'DESHABILITADO') throw new BadRequestException('El especialista no está habilitado');
    if (esp.estado === 'SUSPENDIDO_TEMPORAL' && esp.fechaInicioSuspension) {
      const fe = esp.fechaFinSuspension || new Date(8640000000000000);
      if (esp.fechaInicioSuspension < rango.lt && fe >= rango.gte) {
        throw new BadRequestException('El especialista está suspendido temporalmente en esta fecha');
      }
    }

    const horarios = await prismaTx.horarioEspecialista.findMany({
      where: { especialistaId, diaSemana: rango.gte.getUTCDay(), activo: true },
      select: { horaInicio: true, horaFin: true },
    });
    const inicio = timeToMinutes(horaInicio);
    const fin = timeToMinutes(horaFin);
    if (!horarios.some((horario) => inicio >= timeToMinutes(horario.horaInicio) && fin <= timeToMinutes(horario.horaFin))) {
      throw new BadRequestException('La hora solicitada está fuera del horario del especialista para este día');
    }

    const whereBase: Prisma.CitaWhereInput = {
      fecha: rango,
      AND: [{ estado: { not: 'REAGENDADA' } }, { NOT: { estado: 'CANCELADA', slotLiberado: true } }],
      ...(excludeCitaId ? { id: { not: excludeCitaId } } : {}),
    };

    const tienePasantes = esp.tienePasantes === true;

    if (!tienePasantes || !atendidaPorId) {
      const citasEspecialista = await prismaTx.cita.findMany({
        where: { ...whereBase, especialistaId, atendidaPorId: null },
        select: { horaInicio: true, horaFin: true },
      });
      const conflictoEspecialista = citasEspecialista.find((c) =>
        hasOverlap(c.horaInicio, c.horaFin, horaInicio, horaFin),
      );
      if (conflictoEspecialista) {
        throw new ConflictException('El especialista ya tiene una cita en ese horario');
      }
    }

    if (atendidaPorId) {
      const citasPasante = await prismaTx.cita.findMany({
        where: { ...whereBase, atendidaPorId },
        select: { horaInicio: true, horaFin: true },
      });
      const conflictoPasante = citasPasante.find((c) =>
        hasOverlap(c.horaInicio, c.horaFin, horaInicio, horaFin),
      );
      if (conflictoPasante) {
        throw new ConflictException('El pasante ya tiene una cita asignada en ese horario');
      }
    }

    const citasPaciente = await prismaTx.cita.findMany({
      where: { ...whereBase, pacienteId },
      select: { horaInicio: true, horaFin: true },
    });
    const conflictoPaciente = citasPaciente.find((c) =>
      hasOverlap(c.horaInicio, c.horaFin, horaInicio, horaFin),
    );
    if (conflictoPaciente) {
      throw new ConflictException('El paciente ya tiene una cita en ese horario');
    }
  }
}
