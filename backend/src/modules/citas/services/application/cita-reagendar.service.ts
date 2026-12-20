import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../../common/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import { AuditoriaService } from '../../../auditoria/auditoria.service';
import { CitaDomainService } from '../domain/cita-domain.service';
import { ReagendarCitaDto } from '../../dto/actions.dto';
import { normalizeTime } from '../../../../common/utils/time.utils';
import { validarIntervaloCita } from '../../../../common/utils/duracion-cita';
import { fechaHoyEc, fechaIsoValida, parseEcDate } from '../../../../common/utils/date-ec.utils';
import { transaccionAgenda } from '../domain/cita-transaction';
import { trasladarConsulta } from '../domain/consulta-en-borrador';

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
      const reagendables = dto.porBloqueo
        ? ['PENDIENTE', 'CONFIRMADA', 'EN_ESPERA', 'EN_ATENCION']
        : ['PENDIENTE', 'CONFIRMADA'];
      if (!reagendables.includes(citaOriginal.estado)) throw new BadRequestException('No se puede reagendar esta cita');
      const especialistaId = dto.especialistaId ?? citaOriginal.especialistaId;
      const cambia = especialistaId !== citaOriginal.especialistaId;
      if (cambia) await this.exigirMismaEspecialidad(tx, especialistaId, citaOriginal.especialidad);
      // El pasante pertenece al especialista original.
      const atendidaPorId = cambia ? null : citaOriginal.atendidaPorId;
      await this.domain.conflicts.validarConflictos(especialistaId, citaOriginal.pacienteId, dto.fecha, dto.horaInicio, dto.horaFin, id, tx, atendidaPorId ?? undefined);
      const nc = await tx.cita.create({
        data: {
          especialistaId,
          pacienteId: citaOriginal.pacienteId,
          fecha: parseEcDate(dto.fecha),
          horaInicio: dto.horaInicio,
          horaFin: dto.horaFin,
          duracionMinutos,
          atendidaPorId,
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

      const consultaTrasladadaId = await trasladarConsulta(tx, id, nc.id, { id: especialistaId, cambia });

      await this.auditoriaService.registrar({
        usuarioId: userId,
        accion: 'REAGENDAR_CITA',
        entidad: 'Cita',
        entidadId: id,
        detalle: {
          nuevaFecha: dto.fecha, nuevaHoraInicio: dto.horaInicio, nuevaHoraFin: dto.horaFin,
          estadoAnterior: citaOriginal.estado, nuevaCitaId: nc.id,
          ...(cambia && { especialistaAnteriorId: citaOriginal.especialistaId, especialistaId }),
          ...(consultaTrasladadaId && { consultaTrasladadaId }),
        },
      }, tx);
      return nc;
    });

    return {
      citaOriginal: { id, estado: 'REAGENDADA' },
      nuevaCita,
    };
  }

  private async exigirMismaEspecialidad(tx: Prisma.TransactionClient, especialistaId: string, especialidad: string) {
    const nuevo = await tx.especialista.findUnique({ where: { id: especialistaId }, select: { especialidad: true } });
    if (!nuevo) throw new NotFoundException('Especialista no encontrado');
    if (nuevo.especialidad.trim().toLowerCase() !== especialidad.trim().toLowerCase()) {
      throw new BadRequestException('El nuevo especialista debe ser de la misma especialidad');
    }
  }
}
