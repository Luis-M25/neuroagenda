import { Injectable, ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../common/prisma.service';
import { hasOverlap } from '../../../../common/utils/time.utils';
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
    if (esp.estado === 'SUSPENDIDO_TEMPORAL' && esp.fechaInicioSuspension) {
      const fe = esp.fechaFinSuspension || new Date(8640000000000000);
      if (esp.fechaInicioSuspension < rango.lt && fe >= rango.gte) {
        throw new BadRequestException('El especialista esta suspendido temporalmente en esta fecha');
      }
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
