import { Injectable, BadRequestException, ForbiddenException, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../../../../common/prisma.service';
import { AuditoriaService } from '../../../auditoria/auditoria.service';
import { NotificationDispatcher } from '../../../notificaciones/dispatcher/notification-dispatcher.service';
import { NotificacionesService, TIPO_NOTIFICACION } from '../../../notificaciones/notificaciones.service';
import { UpdateCitaEstadoDto } from '../../dto/actions.dto';
import { fechaHoyEc, parseEcDate } from '../../../../common/utils/date-ec.utils';
import { timeToMinutes } from '../../../../common/utils/time.utils';
import { transaccionAgenda } from '../domain/cita-transaction';
import { admisionResponsable, LIMITE_INASISTENCIAS } from '../domain/inasistencias';
import { citaOperativa } from '../../citas-acceso';
import type { Prisma } from '../../../../generated/prisma/client';

@Injectable()
export class CitaEstadosService {
  private readonly logger = new Logger(CitaEstadosService.name);

  constructor(
    private prisma: PrismaService,
    private auditoriaService: AuditoriaService,
    private notificationDispatcher: NotificationDispatcher,
    private notificacionesService: NotificacionesService,
  ) {}

  async updateEstado(id: string, dto: UpdateCitaEstadoDto, userId: string, userRol: string, permisos: string[] = []) {
    const { actualizada, falta } = await transaccionAgenda(this.prisma, async tx => {
      const cita = await tx.cita.findUnique({
      where: { id },
      include: {
        paciente: { select: { nombres: true, apellidos: true } },
        especialista: { select: { usuarioId: true } },
      },
    });
    if (!cita) throw new NotFoundException('Cita no encontrada');
    if (userRol === 'ESPECIALISTA') {
      if (cita.especialista.usuarioId !== userId || !['EN_ATENCION', 'ATENDIDA', 'NO_ASISTIO'].includes(dto.estado)) {
        throw new ForbiddenException('Solo puede atender o registrar la inasistencia de sus propias citas');
      }
      if (dto.estado === 'EN_ATENCION' && cita.fecha.toISOString().slice(0, 10) !== fechaHoyEc()) {
        throw new BadRequestException('Solo puede iniciar citas del día actual');
      }
    } else if (['PORTERO', 'ENFERMERO'].includes(userRol)) {
      if (dto.estado !== 'EN_ESPERA' || cita.fecha.toISOString().slice(0, 10) !== fechaHoyEc() ||
          !['PENDIENTE', 'CONFIRMADA'].includes(cita.estado) || dto.notaEspecialista !== undefined) {
        throw new ForbiddenException('Solo puede marcar en espera citas de hoy');
      }
    } else if (!['ADMIN', 'ADMISION_PRINCIPAL', 'ADMISION'].includes(userRol)) {
      throw new ForbiddenException('Sin permiso para cambiar el estado');
    } else if (userRol === 'ADMISION') {
      const permiso = { CANCELADA: 'cancelar_cita', NO_ASISTIO: 'marcar_no_asistio', REAGENDADA: 'reagendar_cita' }[dto.estado] ?? 'editar_cita';
      if (!permisos.includes(permiso)) throw new ForbiddenException('Sin permiso para este cambio');
    }
    if (dto.notaEspecialista !== undefined && userRol !== 'ESPECIALISTA') {
      throw new ForbiddenException('Solo el especialista puede escribir la nota');
    }

    const transicionesValidas: Record<string, string[]> = {
      PENDIENTE: ['CONFIRMADA', 'EN_ESPERA', 'EN_ATENCION', 'CANCELADA', 'NO_ASISTIO', 'REAGENDADA'],
      CONFIRMADA: ['EN_ESPERA', 'EN_ATENCION', 'CANCELADA', 'NO_ASISTIO', 'REAGENDADA'],
      EN_ESPERA: ['EN_ATENCION', 'CANCELADA', 'NO_ASISTIO'],
      EN_ATENCION: ['ATENDIDA', 'CANCELADA'],
      REAGENDADA: ['CONFIRMADA', 'EN_ESPERA', 'CANCELADA', 'REAGENDADA'],
    };

    if (!transicionesValidas[cita.estado]?.includes(dto.estado)) {
      throw new BadRequestException(`No se puede cambiar de ${cita.estado} a ${dto.estado}`);
    }

    if (['EN_ATENCION', 'ATENDIDA'].includes(dto.estado) && userRol !== 'ESPECIALISTA') {
      throw new ForbiddenException('Solo el especialista puede marcar en atencion/atendida');
    }

    if (dto.estado === 'ATENDIDA') {
      const consultaHCE = await tx.consultaHCE.findFirst({
        where: { citaId: id },
      });
      if (!consultaHCE || !consultaHCE.motivoConsulta?.trim()) {
        throw new BadRequestException('No se puede marcar como atendida sin haber llenado la consulta en la HCE');
      }
      if (!consultaHCE.firmada) {
        throw new BadRequestException('No se puede marcar como atendida sin firmar digitalmente la HCE');
      }
    }

    if (dto.estado === 'NO_ASISTIO') {
      const fin = parseEcDate(cita.fecha.toISOString().slice(0, 10)).getTime() + timeToMinutes(cita.horaFin) * 60_000;
      if (!Number.isFinite(fin) || Date.now() < fin) {
        throw new BadRequestException('La inasistencia solo se registra después de que termine el horario de la cita');
      }
    }

    const updateData: any = { estado: dto.estado };
    if (dto.notaEspecialista) updateData.notaEspecialista = dto.notaEspecialista;

    if (dto.estado === 'CANCELADA') {
      if (!dto.motivoCancelacion?.trim()) {
        throw new BadRequestException({ message: 'El motivo de cancelación es obligatorio', field: 'motivoCancelacion' });
      }
      let canceladaPor = dto.canceladaPor;
      if (!canceladaPor) {
        canceladaPor = userRol === 'PACIENTE' ? 'PACIENTE' : 'ADMIN';
      }
      updateData.canceladaPor = canceladaPor;
      updateData.motivoCancelacion = dto.motivoCancelacion;
      updateData.fechaCancelacion = new Date();
    }

    const citaActualizada = await tx.cita.update({
      where: { id, estado: cita.estado },
      data: updateData,
      select: citaOperativa,
    });

    await this.auditoriaService.registrar({
      usuarioId: userId,
      accion: `CAMBIO_ESTADO_CITA_${dto.estado}`,
      entidad: 'Cita',
      entidadId: id,
      detalle: { estadoAnterior: cita.estado, nuevoEstado: dto.estado, motivoCancelacion: dto.motivoCancelacion },
    }, tx);
    const falta = dto.estado === 'NO_ASISTIO' ? await this.registrarInasistencia(tx, cita) : null;
    return { actualizada: citaActualizada, falta };
    });
    if (falta) {
      await this.notificarInasistencia(falta).catch(() => this.logger.warn('No se pudo registrar un aviso de inasistencia'));
    }
    return actualizada;
  }

  async liberarHorario(id: string, userId: string) {
    const cita = await this.prisma.cita.findUnique({
      where: { id },
    });
    if (!cita) throw new NotFoundException('Cita no encontrada');
    if (cita.estado !== 'CANCELADA') {
      throw new BadRequestException('Solo se puede liberar el horario de citas canceladas');
    }
    if (cita.slotLiberado) {
      throw new BadRequestException('El horario ya fue liberado');
    }

    const citaActualizada = await this.prisma.cita.update({
      where: { id },
      data: { slotLiberado: true },
    });

    await this.auditoriaService.registrar({
      usuarioId: userId,
      accion: 'LIBERAR_HORARIO',
      entidad: 'Cita',
      entidadId: id,
      detalle: { slotLiberado: true },
    });

    return citaActualizada;
  }

  private async registrarInasistencia(tx: Prisma.TransactionClient, cita: {
    pacienteId: string; especialidad: string; paciente: { nombres: string; apellidos: string }; especialista: { usuarioId: string };
  }) {
    const inasistencia = await tx.inasistenciaPorEspecialidad.upsert({
      where: {
        pacienteId_especialidad: {
          pacienteId: cita.pacienteId,
          especialidad: cita.especialidad,
        },
      },
      update: {
        contador: { increment: 1 },
        ultimaInasistencia: new Date(),
      },
      create: {
        pacienteId: cita.pacienteId,
        especialidad: cita.especialidad,
        contador: 1,
        ultimaInasistencia: new Date(),
      },
    });

    const severidad = inasistencia.contador >= LIMITE_INASISTENCIAS ? 'CRITICA'
      : inasistencia.contador === 1 ? 'BAJA' : 'MEDIA';

    await tx.inasistenciaPorEspecialidad.update({
      where: { id: inasistencia.id },
      data: { ultimaNotificacionSeveridad: severidad },
    });

    return { id: inasistencia.id, paciente: `${cita.paciente.nombres} ${cita.paciente.apellidos}`, pacienteId: cita.pacienteId,
      especialista: cita.especialista.usuarioId, especialidad: cita.especialidad, contador: inasistencia.contador, severidad };
  }

  private async notificarInasistencia(falta: Awaited<ReturnType<CitaEstadosService['registrarInasistencia']>>) {
    const avisoCritico = falta.contador >= LIMITE_INASISTENCIAS
      && await this.notificacionesService.avisarProtocoloCritico(falta.id, falta.especialista);
    const responsables = await this.prisma.usuario.findMany({
      where: { activo: true, OR: [admisionResponsable, { id: falta.especialista }] },
      select: { id: true, email: true },
    });
    for (const usuario of responsables) {
      try {
        if (!avisoCritico) {
          await this.notificacionesService.crear({
            usuarioId: usuario.id, tipo: TIPO_NOTIFICACION.INASISTENCIA_CRITICA,
            titulo: 'Cita marcada como no asistió',
            mensaje: `${falta.paciente}: ${falta.contador} inasistencias en ${falta.especialidad}.`,
            refId: falta.pacienteId, refTipo: 'paciente',
          });
        }
        void this.notificationDispatcher.enviarCorreoInasistencia(usuario.email, falta);
      } catch {
        this.logger.warn('No se pudo entregar el aviso de inasistencia');
      }
    }
  }
}
