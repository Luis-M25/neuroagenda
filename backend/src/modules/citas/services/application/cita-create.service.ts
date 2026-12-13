import { Injectable, Logger, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../../common/prisma.service';
import { AuditoriaService } from '../../../auditoria/auditoria.service';
import { NotificationDispatcher } from '../../../notificaciones/dispatcher/notification-dispatcher.service';
import { CitaDomainService } from '../domain/cita-domain.service';
import { CreateCitaDto } from '../../dto/create-cita.dto';
import { normalizeTime, timeToMinutes } from '../../../../common/utils/time.utils';
import { exigirDuracionCita, validarIntervaloCita } from '../../../../common/utils/duracion-cita';
import { fechaHoyEc, parseEcDate } from '../../../../common/utils/date-ec.utils';
import { telefonoWhatsapp } from '../../../../common/utils/telefono.utils';
import { transaccionAgenda } from '../domain/cita-transaction';

type CitaCreada = Prisma.CitaGetPayload<{ include: { paciente: true; especialista: true } }>;

@Injectable()
export class CitaCreateService {
  private readonly logger = new Logger(CitaCreateService.name);

  constructor(
    private prisma: PrismaService,
    private auditoriaService: AuditoriaService,
    private domain: CitaDomainService,
    private notificaciones: NotificationDispatcher,
  ) {}

  async create(dto: CreateCitaDto, creadoPorId: string) {
    const cita = await transaccionAgenda(this.prisma, (tx) => this.crearEnTx(dto, tx));
    await this.registrarAuditoria(creadoPorId, [cita]);
    await this.notificarConfirmaciones([cita], dto.notificarWhatsapp);
    return cita;
  }

  /** Crea todas las citas de un protocolo en una sola transacción. */
  async crearProtocolo(dtos: CreateCitaDto[], creadoPorId: string) {
    if (!dtos.length) throw new BadRequestException('El protocolo debe incluir al menos una cita');
    if (!dtos[0].pacienteId || dtos.some((dto) => dto.pacienteId !== dtos[0].pacienteId)) {
      throw new BadRequestException('Todas las citas del protocolo deben ser del mismo paciente');
    }
    const tipoProtocolo = dtos[0].tipo?.trim().toUpperCase();
    if (dtos.some((dto) => (dto.tipo?.trim().toUpperCase() || null) !== (tipoProtocolo || null))) {
      throw new BadRequestException('Todas las citas del protocolo deben tener el mismo tipo');
    }

    const protocoloId = randomUUID();
    const citas = await transaccionAgenda(this.prisma, async (tx) => {
      const creadas: CitaCreada[] = [];
      for (const dto of dtos) {
        creadas.push(await this.crearEnTx(dto, tx, protocoloId));
      }
      return creadas;
    });

    await this.registrarAuditoria(creadoPorId, citas);
    await this.notificarConfirmaciones(citas, dtos[0].notificarWhatsapp);
    return citas;
  }

  private async crearEnTx(
    dto: CreateCitaDto,
    tx: Prisma.TransactionClient,
    protocoloId?: string,
  ): Promise<CitaCreada> {
    dto.horaInicio = normalizeTime(dto.horaInicio);
    dto.horaFin = normalizeTime(dto.horaFin);
    const duracionMinutos = validarIntervaloCita(dto.horaInicio, dto.horaFin);
    exigirDuracionCita(dto.duracionMinutos);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dto.fecha) || Number.isNaN(parseEcDate(dto.fecha).getTime())) {
      throw new BadRequestException('Fecha de cita inválida');
    }
    const fechaConsulta = parseEcDate(dto.fecha);
    if (dto.fecha < fechaHoyEc()) {
      throw new BadRequestException('No se pueden crear citas en fechas pasadas');
    }

    const diasSemana = dto.recurrenciaDiasSemana && dto.recurrenciaDiasSemana.length > 0
      ? dto.recurrenciaDiasSemana
      : dto.recurrenciaDiaSemana !== undefined ? [dto.recurrenciaDiaSemana] : undefined;

    const especialista = await tx.especialista.findUnique({
      where: { id: dto.especialistaId },
    });
    if (!especialista) throw new NotFoundException('Especialista no encontrado');
    if (especialista.estado === 'DESHABILITADO') {
      throw new BadRequestException('El especialista no esta habilitado');
    }
    if (especialista.estado === 'SUSPENDIDO_TEMPORAL' && especialista.fechaInicioSuspension) {
      const fin = especialista.fechaFinSuspension || new Date(8640000000000000);
      if (fechaConsulta >= especialista.fechaInicioSuspension && fechaConsulta <= fin) {
        throw new BadRequestException('El especialista esta suspendido temporalmente en esta fecha');
      }
    }

    const paciente = await tx.paciente.findUnique({
      where: { id: dto.pacienteId },
    });
    if (!paciente) throw new NotFoundException('Paciente no encontrado');

    if (paciente.bloqueado) {
      const bloqueadas = paciente.especialidadesBloqueadas
        ? JSON.parse(paciente.especialidadesBloqueadas)
        : [];
      if (bloqueadas.includes(dto.especialidad)) {
        throw new ForbiddenException('El paciente esta bloqueado para esta especialidad');
      }
    }

    const tipo = dto.tipo?.trim().toUpperCase() || null;
    const evaluacionesPrevias = await tx.cita.count({
      where: { pacienteId: dto.pacienteId, tipo: 'EVALUACION' },
    });
    if (evaluacionesPrevias === 0 && tipo !== 'EVALUACION') {
      throw new BadRequestException('El primer protocolo del paciente debe ser EVALUACION');
    }

    const diaSemana = fechaConsulta.getUTCDay();
    const horariosDia = await tx.horarioEspecialista.findMany({
      where: { especialistaId: dto.especialistaId, diaSemana, activo: true },
    });
    if (horariosDia.length === 0) {
      throw new BadRequestException('El especialista no tiene horario para este dia de la semana');
    }
    const dtoStart = timeToMinutes(dto.horaInicio);
    const dtoEnd = timeToMinutes(dto.horaFin);
    const dentroDeHorario = horariosDia.some(h => {
      const hStart = timeToMinutes(h.horaInicio);
      const hEnd = timeToMinutes(h.horaFin);
      return dtoStart >= hStart && dtoEnd <= hEnd;
    });
    if (!dentroDeHorario) {
      throw new BadRequestException('La hora solicitada esta fuera del horario del especialista para este dia');
    }

    let atendidaId = dto.atendidaPorId || null;
    if (!atendidaId && dto.atendidoPorCedula && dto.atendidoPorNombre) {
      if (!/^\d{10}$/.test(dto.atendidoPorCedula.trim())) {
        throw new BadRequestException('La cedula del pasante debe tener 10 digitos');
      }
      let pasante = await tx.pasante.findFirst({
        where: { especialistaId: dto.especialistaId, numeroIdentificacion: dto.atendidoPorCedula.trim() },
      });
      if (!pasante) {
        pasante = await tx.pasante.create({
          data: {
            especialistaId: dto.especialistaId,
            nombres: dto.atendidoPorNombre.trim(),
            apellidos: '',
            tipoIdentificacion: 'CEDULA',
            numeroIdentificacion: dto.atendidoPorCedula.trim(),
          },
        });
      }
      atendidaId = pasante.id;
    }

    await this.domain.conflicts.validarConflictos(
      dto.especialistaId,
      dto.pacienteId,
      dto.fecha,
      dto.horaInicio,
      dto.horaFin,
      undefined,
      tx,
      atendidaId || undefined,
    );

    const origen = await tx.cita.create({
      data: {
        especialistaId: dto.especialistaId,
        pacienteId: dto.pacienteId,
        fecha: fechaConsulta,
        horaInicio: dto.horaInicio,
        horaFin: dto.horaFin,
        duracionMinutos,
        especialidad: dto.especialidad,
        lugar: dto.lugar,
        motivo: dto.motivo || '',
        tipo,
        protocoloId: protocoloId ?? dto.protocoloId ?? null,
        notaAdmin: dto.notaAdmin,
        esRecurrente: dto.esRecurrente || false,
        atendidaPorId: atendidaId || null,
        recurrenciaDiaSemana: dto.recurrenciaDiaSemana,
        recurrenciaFechaFin: dto.recurrenciaFechaFin ? parseEcDate(dto.recurrenciaFechaFin) : null,
        recurrenciaDiasSemana: diasSemana ? JSON.stringify(diasSemana) : null,
        recurrenciaCantidad: dto.recurrenciaCantidad || null,
      },
      include: { paciente: true, especialista: true },
    });
    if (dto.esRecurrente && (dto.recurrenciaDetalle?.length || dto.recurrenciaCantidad || dto.recurrenciaFechaFin)) {
      await this.domain.recurrence.generarCitasRecurrentes(origen, dto, diasSemana ?? [], tx);
    }
    return origen;
  }

  private async registrarAuditoria(creadoPorId: string, citas: CitaCreada[]) {
    for (const cita of citas) {
      await this.auditoriaService.registrar({
        usuarioId: creadoPorId,
        accion: 'CREAR_CITA',
        entidad: 'Cita',
        entidadId: cita.id,
        detalle: {
          pacienteId: cita.pacienteId,
          especialistaId: cita.especialistaId,
          fecha: cita.fecha.toISOString().slice(0, 10),
          horaInicio: cita.horaInicio,
          protocoloId: cita.protocoloId,
        },
      });
    }
  }

  private async notificarConfirmaciones(citas: CitaCreada[], notificarWhatsapp?: boolean) {
    if (!notificarWhatsapp || !citas.length) return;
    const { paciente, especialista } = citas[0];
    const telefono = telefonoWhatsapp(paciente.telefono);
    if (!telefono) return;

    try {
      for (const cita of citas) {
        const enviado = await this.notificaciones.dispatchConfirmacion(telefono, {
          paciente: `${paciente.nombres} ${paciente.apellidos}`,
          especialista: `${especialista.nombres} ${especialista.apellidos}`,
          especialidad: cita.especialidad,
          fecha: cita.fecha.toISOString().slice(0, 10),
          hora: cita.horaInicio,
          lugar: cita.lugar,
        });
        if (enviado) {
          await this.prisma.cita.update({ where: { id: cita.id }, data: { whatsappEnviado: true } });
        }
      }
    } catch (error) {
      // La cita ya quedó guardada; una falla de notificación no debe deshacerla.
      this.logger.error('No se pudo enviar la confirmación de la cita', error as Error);
    }
  }
}
