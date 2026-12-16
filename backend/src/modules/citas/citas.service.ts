import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { CitaDomainService } from './services/domain/cita-domain.service';
import { CitaCreateService } from './services/application/cita-create.service';
import { CitaUpdateService } from './services/application/cita-update.service';
import { CitaEstadosService } from './services/application/cita-estados.service';
import { CitaReagendarService } from './services/application/cita-reagendar.service';
import { CreateCitaDto } from './dto/create-cita.dto';
import { UpdateCitaDto } from './dto/update-cita.dto';
import { UpdateCitaEstadoDto, ReagendarCitaDto, ReagendarMasivoDto } from './dto/actions.dto';
import { rangoDiasAgenda } from '../../common/utils/date-ec.utils';
import { CitaFiltersDto } from './dto/queries.dto';
import { filtroNombrePaciente } from '../../common/utils/busqueda-paciente';
import { alcanceCitas, citaOperativa, soloDatosOperativos, type ActorCitas } from './citas-acceso';

@Injectable()
export class CitasService {
  constructor(
    private prisma: PrismaService,
    readonly domain: CitaDomainService,
    private createService: CitaCreateService,
    private updateService: CitaUpdateService,
    private estadosService: CitaEstadosService,
    private reagendarService: CitaReagendarService,
  ) {}

  async create(dto: CreateCitaDto, creadoPorId: string) {
    return this.createService.create(dto, creadoPorId);
  }

  async crearProtocolo(citas: CreateCitaDto[], creadoPorId: string) {
    return this.createService.crearProtocolo(citas, creadoPorId);
  }

  async findAll(filters: CitaFiltersDto, actor: ActorCitas) {
    return this.prisma.cita.findMany({
      where: this.construirWhere(filters, actor),
      ...(filters.limite ? { skip: ((filters.pagina ?? 1) - 1) * filters.limite, take: filters.limite } : {}),
      select: this.selectListado(actor),
      orderBy: [{ fecha: 'desc' }, { horaInicio: 'desc' }, { id: 'asc' }],
    });
  }

  /** Listado paginado para la pantalla administrativa; devuelve el total de coincidencias. */
  async findAllPaginado(filters: CitaFiltersDto, actor: ActorCitas) {
    const where = this.construirWhere(filters, actor);
    const pagina = filters.pagina ?? 1;
    const limite = filters.limite ?? 25;
    const [data, total] = await this.prisma.$transaction([
      this.prisma.cita.findMany({
        where,
        skip: (pagina - 1) * limite,
        take: limite,
        select: this.selectListado(actor),
        orderBy: [{ fecha: 'desc' }, { horaInicio: 'desc' }, { id: 'asc' }],
      }),
      this.prisma.cita.count({ where }),
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    return { data, total, pagina, limite, totalPaginas: Math.max(1, Math.ceil(total / limite)) };
  }

  private construirWhere(filters: CitaFiltersDto, actor: ActorCitas) {
    const where: Prisma.CitaWhereInput = { AND: [alcanceCitas(actor)] };
    if (filters.especialistaId) where.especialistaId = filters.especialistaId;
    if (filters.pacienteId) where.pacienteId = filters.pacienteId;
    if (filters.estado) where.estado = filters.estado;
    if (filters.especialidad) {
      where.especialidad = { contains: filters.especialidad };
    }
    if (filters.fechaInicio || filters.fechaFin) {
      where.fecha = {
        gte: filters.fechaInicio ? rangoDiasAgenda(filters.fechaInicio).gte : undefined,
        lt: filters.fechaFin ? rangoDiasAgenda(filters.fechaFin).lt : undefined,
      };
    }
    where.paciente = filtroNombrePaciente(filters.searchPaciente, true);
    return where;
  }

  private selectListado(actor: ActorCitas) {
    if (soloDatosOperativos(actor)) return citaOperativa;
    return {
      id: true, especialistaId: true, pacienteId: true,
      fecha: true, horaInicio: true, horaFin: true, duracionMinutos: true,
      especialidad: true, lugar: true, motivo: true, notaAdmin: true,
      notaEspecialista: actor.rol !== 'ADMISION', estado: true, tipo: true, protocoloId: true,
      esRecurrente: true, recurrenciaDiaSemana: true, recurrenciaDiasSemana: true,
      recurrenciaCantidad: true, recurrenciaFechaFin: true,
      citaOrigenId: true, citaReagendadaId: true,
      notasModificacion: true, fechaModificacion: true,
      whatsappEnviado: true, whatsappConfirmado: true,
      canceladaPor: true, motivoCancelacion: true, fechaCancelacion: true,
      atendidaPorId: true,
      createdAt: true, updatedAt: true,
      paciente: {
        select: { id: true, nombres: true, apellidos: true, numeroIdentificacion: true, telefono: true },
      },
      especialista: {
        select: { id: true, nombres: true, apellidos: true, especialidad: true, sede: true, consultorioPredeterminado: true },
      },
      citasDerivadas: {
        where: alcanceCitas(actor),
        select: { id: true, fecha: true, horaInicio: true, estado: true },
        orderBy: { fecha: 'asc' as const },
      },
    };
  }

  async findOne(id: string, actor: ActorCitas) {
    const alcance = alcanceCitas(actor);
    const referencia = { id: true, fecha: true, horaInicio: true, horaFin: true, estado: true };
    const cita = await this.prisma.cita.findFirst({
      where: { id, AND: [alcance] },
      select: soloDatosOperativos(actor) ? citaOperativa : {
        ...citaOperativa, notaAdmin: true, notaEspecialista: actor.rol !== 'ADMISION', motivo: true,
        tipo: true, protocoloId: true, esRecurrente: true, recurrenciaDiaSemana: true,
        recurrenciaCantidad: true, recurrenciaDiasSemana: true, recurrenciaFechaFin: true,
        enviosConfirmacion: { select: { canal: true, estado: true, entregadaEn: true }, orderBy: { canal: 'asc' } },
        canceladaPor: true, motivoCancelacion: true, fechaCancelacion: true, slotLiberado: true,
        notasModificacion: true, fechaModificacion: true, atendidaPorId: true, createdAt: true,
        paciente: { select: { ...citaOperativa.paciente.select, fechaNacimiento: true, telefono: true } },
        citaOriginal: { select: referencia }, citaReagendada: { select: referencia },
        modificadaPor: { select: { email: true } },
        modificaciones: {
          orderBy: { createdAt: 'desc' },
          include: { modificadaPor: { select: { email: true } } },
        },
        citasDerivadas: {
          where: alcance,
          orderBy: { fecha: 'asc' },
          select: { ...referencia,
            paciente: { select: { id: true, nombres: true, apellidos: true } },
          },
        },
      },
    });
    if (!cita) throw new NotFoundException('Cita no encontrada');
    return cita;
  }

  async update(id: string, dto: UpdateCitaDto, userId: string) {
    return this.updateService.update(id, dto, userId);
  }

  async updateEstado(id: string, dto: UpdateCitaEstadoDto, userId: string, userRol: string, permisos?: string[]) {
    return this.estadosService.updateEstado(id, dto, userId, userRol, permisos);
  }

  async reagendar(id: string, dto: ReagendarCitaDto, userId: string) {
    return this.reagendarService.reagendar(id, dto, userId);
  }

  async reagendarMasivo(dto: ReagendarMasivoDto, userId: string) {
    const results = [];
    for (const cita of dto.citas) {
      try {
        const result = await this.reagendarService.reagendar(cita.id, {
          fecha: cita.fecha,
          horaInicio: cita.horaInicio,
          horaFin: cita.horaFin,
          notasModificacion: dto.notasModificacion,
        }, userId);
        results.push({ id: cita.id, success: true, data: result });
      } catch (e: any) {
        results.push({ id: cita.id, success: false, error: e.message });
      }
    }
    return results;
  }

  async liberarHorario(id: string, userId: string) {
    return this.estadosService.liberarHorario(id, userId);
  }

  async getCitasDelDia(actor: ActorCitas) {
    return this.domain.slots.getCitasDelDia(actor);
  }
}
