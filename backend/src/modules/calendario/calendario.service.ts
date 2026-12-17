import { Injectable, NotFoundException, ConflictException, BadRequestException, ForbiddenException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { fechaHoyEc, fechaIsoValida, parseEcDate, rangoDiasAgenda } from '../../common/utils/date-ec.utils';
import { transaccionAgenda } from '../citas/services/domain/cita-transaction';
import { citasPendientesDeBloqueo, errorCitasPendientes, impedirCancelarBorradores } from '../especialistas/bloqueo-grupal-citas';
import type { ActualizarBloqueoDiaDto, BloquearDiaDto } from './dto/bloqueo-dia.dto';

@Injectable()
export class CalendarioService {
  constructor(
    private prisma: PrismaService,
    private auditoriaService: AuditoriaService,
  ) {}

  async getEventos(fechaInicio: string, fechaFin: string, especialistaId?: string, userId?: string, userRol?: string) {
    if (!fechaIsoValida(fechaInicio) || !fechaIsoValida(fechaFin) || fechaInicio > fechaFin) {
      throw new BadRequestException('Rango de fechas del calendario inválido');
    }
    const porteria = userRol === 'PORTERO';
    const hoy = fechaHoyEc();
    if (porteria && (hoy < fechaInicio || hoy > fechaFin)) return [];
    const where: Prisma.CitaWhereInput = {
      fecha: porteria ? rangoDiasAgenda(hoy) : rangoDiasAgenda(fechaInicio, fechaFin),
      // Una cita cancelada sigue a la vista mientras su horario no se libere.
      NOT: { estado: 'CANCELADA', slotLiberado: true },
    };

    if (userRol === 'ESPECIALISTA') {
      if (!userId) throw new ForbiddenException('Especialista no autorizado');
      const esp = await this.prisma.especialista.findUnique({ where: { usuarioId: userId }, select: { id: true } });
      if (!esp || (especialistaId && especialistaId !== esp.id)) {
        throw new ForbiddenException('Solo puede consultar su propio calendario');
      }
      where.especialistaId = esp.id;
    } else if (especialistaId) {
      where.especialistaId = especialistaId;
    }

    const citas = await this.prisma.cita.findMany({
      where,
      select: {
        id: true, fecha: true, horaInicio: true, horaFin: true, estado: true, lugar: true, motivo: !porteria,
        paciente: { select: { nombres: true, apellidos: true, telefono: !porteria } },
        especialista: { select: { id: true, nombres: true, apellidos: true, especialidad: true } },
      },
      orderBy: [{ fecha: 'asc' }, { horaInicio: 'asc' }],
    });

    const coloresPorEstado: Record<string, string> = {
      PENDIENTE: '#f59e0b',
      CONFIRMADA: '#3b82f6',
      EN_ESPERA: '#8b5cf6',
      EN_ATENCION: '#10b981',
      ATENDIDA: '#6b7280',
      NO_ASISTIO: '#ef4444',
      CANCELADA: '#dc2626',
      REAGENDADA: '#f97316',
    };

    return citas.map((cita) => ({
      id: cita.id,
      title: `${cita.especialista.nombres.split(' ')[0]} ${cita.especialista.apellidos.split(' ')[0]}`,
      start: `${cita.fecha.toISOString().split('T')[0]}T${cita.horaInicio}:00`,
      end: `${cita.fecha.toISOString().split('T')[0]}T${cita.horaFin}:00`,
      backgroundColor: coloresPorEstado[cita.estado] || '#6b7280',
      borderColor: coloresPorEstado[cita.estado] || '#6b7280',
      extendedProps: {
        citaId: cita.id,
        estado: cita.estado,
        especialista: `${cita.especialista.nombres} ${cita.especialista.apellidos}`,
        especialistaId: cita.especialista.id,
        especialidad: cita.especialista.especialidad,
        paciente: `${cita.paciente.nombres} ${cita.paciente.apellidos}`,
        ...(!porteria ? { pacienteTelefono: cita.paciente.telefono, motivo: cita.motivo } : {}),
        lugar: cita.lugar,
      },
    }));
  }

  async bloquearDia(dto: BloquearDiaDto, userId: string) {
    if (!dto.fecha || !dto.motivo) {
      throw new BadRequestException('Fecha y motivo son requeridos');
    }

    if (!fechaIsoValida(dto.fecha)) {
      throw new BadRequestException('Fecha de bloqueo inválida');
    }
    const fecha = parseEcDate(dto.fecha);
    const rango = rangoDiasAgenda(dto.fecha);
    return transaccionAgenda(this.prisma, async (tx) => {
      const existente = await tx.diaBloqueado.findFirst({ where: { fecha: rango, activo: true } });
      if (existente) {
        throw new ConflictException('El día ya está bloqueado');
      }

      if (dto.fecha < fechaHoyEc()) {
        throw new BadRequestException('No se puede bloquear una fecha pasada');
      }

      const citasDelDia = await citasPendientesDeBloqueo(tx, undefined, { desde: dto.fecha, hasta: dto.fecha });

      if (citasDelDia.length > 0) {
        if (dto.cancelarCitas) {
          impedirCancelarBorradores(citasDelDia);
          await tx.cita.updateMany({
            where: { id: { in: citasDelDia.map((cita) => cita.id) } },
            data: {
              estado: 'CANCELADA',
              canceladaPor: 'SISTEMA',
              motivoCancelacion: `Día bloqueado: ${dto.motivo}`,
              fechaCancelacion: new Date(),
              slotLiberado: true,
            },
          });
        } else {
          return {
            requiereAccion: true,
            citasAfectadas: citasDelDia.map((c) => ({ ...c, fecha: dto.fecha })),
            mensaje: `Hay ${citasDelDia.length} citas activas en esta fecha. Debe cancelarlas o reagendarlas.`,
          };
        }
      }

      const bloqueo = await tx.diaBloqueado.upsert({
        where: { fecha },
        update: { motivo: dto.motivo, activo: true },
        create: { fecha, motivo: dto.motivo },
      });

      await this.auditoriaService.registrar({
        usuarioId: userId,
        accion: 'BLOQUEAR_DIA',
        entidad: 'DiaBloqueado',
        entidadId: bloqueo.id,
        detalle: {
          fecha: dto.fecha,
          motivo: dto.motivo,
          citasAfectadas: citasDelDia.length,
          citasCanceladas: dto.cancelarCitas ? citasDelDia.length : 0,
          ...(dto.cancelarCitas && { citaIds: citasDelDia.map((cita) => cita.id) }),
        },
      }, tx);
      return bloqueo;
    });
  }

  async actualizarBloqueo(id: string, dto: ActualizarBloqueoDiaDto) {
    return transaccionAgenda(this.prisma, async (tx) => {
      const bloqueo = await tx.diaBloqueado.findUnique({ where: { id } });
      if (!bloqueo) throw new NotFoundException('Bloqueo no encontrado');

      // Volver a activar un bloqueo exige lo mismo que crearlo: el día pudo llenarse entretanto.
      if (dto.activo && !bloqueo.activo) {
        const dia = bloqueo.fecha.toISOString().slice(0, 10);
        const citas = await citasPendientesDeBloqueo(tx, undefined, { desde: dia, hasta: dia });
        if (citas.length > 0) throw errorCitasPendientes(citas);
      }
      return tx.diaBloqueado.update({
        where: { id },
        data: { motivo: dto.motivo ?? undefined, activo: dto.activo ?? undefined },
      });
    });
  }

  async eliminarBloqueo(id: string) {
    const bloqueo = await this.prisma.diaBloqueado.findUnique({ where: { id } });
    if (!bloqueo) throw new NotFoundException('Bloqueo no encontrado');

    return this.prisma.diaBloqueado.update({
      where: { id },
      data: { activo: false },
    });
  }

  async getDiasBloqueados(fechaInicio?: string, fechaFin?: string) {
    if ((fechaInicio && !fechaIsoValida(fechaInicio)) || (fechaFin && !fechaIsoValida(fechaFin))) {
      throw new BadRequestException('Rango de días bloqueados inválido');
    }
    const where: Prisma.DiaBloqueadoWhereInput = { activo: true, fecha: {
      gte: fechaInicio ? rangoDiasAgenda(fechaInicio).gte : undefined,
      lt: fechaFin ? rangoDiasAgenda(fechaFin).lt : undefined,
    } };
    return this.prisma.diaBloqueado.findMany({ where, orderBy: { fecha: 'asc' } });
  }

  async getTodasFechasBloqueadas() {
    const [diasBloqueados, feriados] = await Promise.all([
      this.prisma.diaBloqueado.findMany({
        where: { activo: true },
        select: { fecha: true, motivo: true, id: true },
        orderBy: { fecha: 'asc' },
      }),
      this.prisma.feriado.findMany({
        where: { activo: true },
        select: { fecha: true, nombre: true, id: true },
        orderBy: { fecha: 'asc' },
      }),
    ]);

    return {
      diasBloqueados: diasBloqueados.map((d) => ({
        ...d,
        fecha: d.fecha.toISOString().split('T')[0],
        tipo: 'BLOQUEO',
      })),
      feriados: feriados.map((f) => ({
        ...f,
        fecha: f.fecha.toISOString().split('T')[0],
        tipo: 'FERIADO',
      })),
    };
  }
}
