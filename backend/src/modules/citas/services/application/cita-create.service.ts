import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma } from '../../../../generated/prisma/client';
import { PrismaService } from '../../../../common/prisma.service';
import { AuditoriaService } from '../../../auditoria/auditoria.service';
import { encolarConfirmaciones } from '../../../notificaciones/confirmaciones/encolar-confirmaciones';
import { CitaDomainService } from '../domain/cita-domain.service';
import { CreateCitaDto } from '../../dto/create-cita.dto';
import { normalizeTime } from '../../../../common/utils/time.utils';
import { exigirDuracionCita, validarIntervaloCita } from '../../../../common/utils/duracion-cita';
import { fechaHoyEc, fechaIsoValida, parseEcDate } from '../../../../common/utils/date-ec.utils';
import { transaccionAgenda } from '../domain/cita-transaction';

type CitaCreada = Prisma.CitaGetPayload<{ include: { paciente: true; especialista: true } }>
  & { confirmaciones?: Awaited<ReturnType<typeof encolarConfirmaciones>> };

@Injectable()
export class CitaCreateService {
  constructor(
    private prisma: PrismaService,
    private auditoriaService: AuditoriaService,
    private domain: CitaDomainService,
  ) {}

  async create(dto: CreateCitaDto, creadoPorId: string) {
    return transaccionAgenda(this.prisma, async (tx) => {
      const creada = await this.crearEnTx(dto, tx);
      await this.registrarAuditoria(tx, creadoPorId, [creada]);
      return creada;
    });
  }

  /** Crea todas las citas de un protocolo en una sola transacción. */
  async crearProtocolo(dtos: CreateCitaDto[], creadoPorId: string) {
    if (!dtos.length) throw new BadRequestException('El protocolo debe incluir al menos una cita');
    if (!dtos[0].pacienteId || dtos.some((dto) => dto.pacienteId !== dtos[0].pacienteId)) {
      throw new BadRequestException('Todas las citas del protocolo deben ser del mismo paciente');
    }
    const tipoProtocolo = dtos[0].tipo?.trim().toUpperCase();
    if (!tipoProtocolo || !['EVALUACION', 'CONTROL', 'UNICA', 'MANTENIMIENTO'].includes(tipoProtocolo)) {
      throw new BadRequestException('Seleccione un tipo de protocolo válido');
    }
    if (dtos.some((dto) => (dto.tipo?.trim().toUpperCase() || null) !== (tipoProtocolo || null))) {
      throw new BadRequestException('Todas las citas del protocolo deben tener el mismo tipo');
    }

    const protocoloId = randomUUID();
    return transaccionAgenda(this.prisma, async (tx) => {
      const creadas: CitaCreada[] = [];
      for (const dto of dtos) {
        creadas.push(await this.crearEnTx(dto, tx, protocoloId));
      }
      await this.registrarAuditoria(tx, creadoPorId, creadas);
      return creadas;
    });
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

    if (!fechaIsoValida(dto.fecha)) {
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
      throw new BadRequestException('El especialista no está habilitado');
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
        throw new ForbiddenException('El paciente está bloqueado para esta especialidad');
      }
    }

    const tipo = dto.tipo?.trim().toUpperCase() || null;
    const evaluacionesPrevias = await tx.cita.count({
      where: { pacienteId: dto.pacienteId, tipo: 'EVALUACION' },
    });
    if (evaluacionesPrevias === 0 && tipo !== 'EVALUACION') {
      throw new BadRequestException('El primer protocolo del paciente debe ser EVALUACION');
    }

    let atendidaId = dto.atendidaPorId || null;
    if (!atendidaId && dto.atendidoPorCedula && dto.atendidoPorNombre) {
      if (!/^\d{10}$/.test(dto.atendidoPorCedula.trim())) {
        throw new BadRequestException('La cédula del pasante debe tener 10 dígitos');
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
    const derivadas = dto.esRecurrente && (dto.recurrenciaDetalle?.length || dto.recurrenciaCantidad || dto.recurrenciaFechaFin)
      ? await this.domain.recurrence.generarCitasRecurrentes(origen, dto, diasSemana ?? [], tx) : [];
    const confirmaciones = await encolarConfirmaciones(tx, [origen.id, ...derivadas], dto, paciente.telefono);
    return confirmaciones ? { ...origen, confirmaciones } : origen;
  }

  private async registrarAuditoria(tx: Prisma.TransactionClient, creadoPorId: string, citas: CitaCreada[]) {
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
      }, tx);
    }
  }

}
