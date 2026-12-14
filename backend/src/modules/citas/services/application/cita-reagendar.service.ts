import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../common/prisma.service';
import { AuditoriaService } from '../../../auditoria/auditoria.service';
import { CitaDomainService } from '../domain/cita-domain.service';
import { ReagendarCitaDto } from '../../dto/actions.dto';
import { normalizeTime } from '../../../../common/utils/time.utils';
import { validarIntervaloCita } from '../../../../common/utils/duracion-cita';
import { fechaHoyEc, fechaIsoValida, parseEcDate } from '../../../../common/utils/date-ec.utils';
import { transaccionAgenda } from '../domain/cita-transaction';

@Injectable()
export class CitaReagendarService {
  constructor(
    private prisma: PrismaService,
    private auditoriaService: AuditoriaService,
    private domain: CitaDomainService,
  ) {}

  async reagendar(id: string, dto: ReagendarCitaDto, userId: string) {
    if (!fechaIsoValida(dto.fecha) || dto.fecha < fechaHoyEc()) {
      throw new BadRequestException('Seleccione una fecha válida, desde hoy en adelante');
    }
    dto.horaInicio = normalizeTime(dto.horaInicio);
    dto.horaFin = normalizeTime(dto.horaFin);
    const duracionMinutos = validarIntervaloCita(dto.horaInicio, dto.horaFin);

    const nuevaCita = await transaccionAgenda(this.prisma, async (tx) => {
      const citaOriginal = await tx.cita.findUnique({ where: { id } });
      if (!citaOriginal) throw new NotFoundException('Cita no encontrada');
      if (!['PENDIENTE', 'CONFIRMADA'].includes(citaOriginal.estado)) throw new BadRequestException('No se puede reagendar esta cita');
      await this.domain.conflicts.validarConflictos(citaOriginal.especialistaId, citaOriginal.pacienteId, dto.fecha, dto.horaInicio, dto.horaFin, id, tx, citaOriginal.atendidaPorId ?? undefined);
      const nc = await tx.cita.create({
        data: {
          especialistaId: citaOriginal.especialistaId,
          pacienteId: citaOriginal.pacienteId,
          fecha: parseEcDate(dto.fecha),
          horaInicio: dto.horaInicio,
          horaFin: dto.horaFin,
          duracionMinutos,
          atendidaPorId: citaOriginal.atendidaPorId,
          tipo: citaOriginal.tipo,
          protocoloId: citaOriginal.protocoloId,
          especialidad: citaOriginal.especialidad,
          lugar: citaOriginal.lugar,
          motivo: citaOriginal.motivo,
          notaAdmin: citaOriginal.notaAdmin,
          estado: 'PENDIENTE',
          notasModificacion: dto.notasModificacion || 'Cita reagendada',
          modificadaPorId: userId,
          fechaModificacion: new Date(),
          citaOrigenId: id,
        },
        include: {
          paciente: { select: { nombres: true, apellidos: true, telefono: true } },
          especialista: { select: { nombres: true, apellidos: true, especialidad: true } },
        },
      });

      await tx.cita.update({
        where: { id },
        data: {
          estado: 'REAGENDADA',
          citaReagendadaId: nc.id,
          notasModificacion: dto.notasModificacion || 'Cita reagendada',
          modificadaPorId: userId,
          fechaModificacion: new Date(),
        },
      });

      await this.auditoriaService.registrar({
        usuarioId: userId,
        accion: 'REAGENDAR_CITA',
        entidad: 'Cita',
        entidadId: id,
        detalle: { nuevaFecha: dto.fecha, nuevaHoraInicio: dto.horaInicio, nuevaHoraFin: dto.horaFin },
      }, tx);
      return nc;
    });

    return {
      citaOriginal: { id, estado: 'REAGENDADA' },
      nuevaCita,
    };
  }
}
