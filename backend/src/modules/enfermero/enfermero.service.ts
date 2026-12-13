import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { NotificacionesService, TIPO_NOTIFICACION } from '../notificaciones/notificaciones.service';
import { CreateSignosVitalesDto, CreateAlergiaDto, CreateAntecedenteDto } from './dto/signos-vitales.dto';
import { fechaHoyEc, rangoDiasAgenda } from '../../common/utils/date-ec.utils';
import { bloquearConsultaEditable } from '../hce/hce-access.policy';

@Injectable()
export class EnfermeroService {
  constructor(
    private prisma: PrismaService,
    private auditoriaService: AuditoriaService,
    private notificacionesService: NotificacionesService,
  ) {}

  async getCitasHoy() {
    const citas = await this.prisma.cita.findMany({
      where: {
        fecha: rangoDiasAgenda(fechaHoyEc()),
        estado: { in: ['PENDIENTE', 'CONFIRMADA', 'EN_ESPERA'] },
      },
      include: {
        paciente: {
          select: {
            id: true, nombres: true, apellidos: true,
            tipoIdentificacion: true, numeroIdentificacion: true,
            genero: true, telefono: true,
            grupoSanguineo: true, tipoSeguro: true,
            alergias: true, enfermedadesPreexistentes: true,
          },
        },
        especialista: {
          select: {
            id: true, nombres: true, apellidos: true,
            especialidad: true, consultorioPredeterminado: true,
          },
        },
        consultaHCE: {
          select: {
            id: true,
            _count: { select: { signosVitales: true } },
          },
        },
      },
      orderBy: [{ fecha: 'asc' }, { horaInicio: 'asc' }],
    });

    return citas.map((c) => ({
      ...c,
      triajeCompletado: (c.consultaHCE?._count?.signosVitales ?? 0) > 0,
    }));
  }

  async getDatosTriaje(pacienteId: string) {
    const paciente = await this.prisma.paciente.findUnique({
      where: { id: pacienteId },
      include: {
        signosVitales: { orderBy: { fecha: 'desc' }, take: 5 },
        historialAlergias: { where: { activa: true } },
        antecedentes: { orderBy: { createdAt: 'desc' }, take: 10 },
        problemasActivos: { where: { estado: 'ACTIVO' } },
      },
    });

    if (!paciente) throw new NotFoundException('Paciente no encontrado');

    const { historialAlergias, ...rest } = paciente;
    return { ...rest, alergias: historialAlergias };
  }

  async guardarSignosVitales(citaId: string, dto: CreateSignosVitalesDto, userId: string) {
    const imc = dto.peso && dto.talla
      ? Math.round((dto.peso / (dto.talla / 100) ** 2) * 10) / 10
      : dto.imc;
    return this.prisma.$transaction(async (tx) => {
      const cita = await tx.cita.findUnique({
        where: { id: citaId },
        select: { pacienteId: true, especialistaId: true, consultaHCE: { select: { id: true } } },
      });
      if (!cita) throw new NotFoundException('Cita no encontrada');
      if (!cita.consultaHCE) {
        await tx.consultaHCE.createMany({
          data: { pacienteId: cita.pacienteId, citaId, especialistaId: cita.especialistaId },
          skipDuplicates: true,
        });
      }
      const consulta = cita.consultaHCE ?? await tx.consultaHCE.findUniqueOrThrow({ where: { citaId }, select: { id: true } });
      await bloquearConsultaEditable(tx, consulta.id);

      const creado = await tx.signoVital.create({
        data: {
          pacienteId: cita.pacienteId,
          consultaId: consulta.id,
          presionArterial: dto.presionArterial,
          frecuenciaCardiaca: dto.frecuenciaCardiaca,
          temperatura: dto.temperatura,
          saturacionOxigeno: dto.saturacionOxigeno,
          peso: dto.peso,
          talla: dto.talla,
          imc,
          dolorEVA: dto.dolorEVA,
          observaciones: dto.observaciones,
        },
      });

      await this.auditoriaService.registrar({
        usuarioId: userId,
        accion: 'REGISTRAR_SIGNOS_VITALES',
        entidad: 'SignoVital',
        entidadId: creado.id,
        detalle: { citaId, pacienteId: cita.pacienteId },
      }, tx);

      return creado;
    });

  }

  async guardarAlergias(citaId: string, dto: CreateAlergiaDto, userId: string) {
    const cita = await this.prisma.cita.findUnique({
      where: { id: citaId },
    });
    if (!cita) throw new NotFoundException('Cita no encontrada');

    return this.prisma.$transaction(async (tx) => {
      const alergia = await tx.alergia.create({
        data: {
          pacienteId: cita.pacienteId, tipo: dto.tipo, descripcion: dto.descripcion,
          gravedad: dto.gravedad || 'LEVE', activa: true,
        },
      });

      await this.auditoriaService.registrar({
        usuarioId: userId, accion: 'REGISTRAR_ALERGIA', entidad: 'Alergia',
        entidadId: alergia.id, detalle: { citaId, pacienteId: cita.pacienteId },
      }, tx);
      return alergia;
    });
  }

  async guardarAntecedentes(citaId: string, dto: CreateAntecedenteDto, userId: string) {
    const cita = await this.prisma.cita.findUnique({
      where: { id: citaId },
    });
    if (!cita) throw new NotFoundException('Cita no encontrada');

    return this.prisma.$transaction(async (tx) => {
      const antecedente = await tx.antecedente.create({
        data: {
          pacienteId: cita.pacienteId, tipo: dto.tipo, descripcion: dto.descripcion, categoria: dto.categoria,
          fechaDiagnostico: dto.fechaDiagnostico ? new Date(dto.fechaDiagnostico) : null, registradoPorId: userId,
        },
      });

      await this.auditoriaService.registrar({
        usuarioId: userId, accion: 'REGISTRAR_ANTECEDENTE', entidad: 'Antecedente',
        entidadId: antecedente.id, detalle: { citaId, pacienteId: cita.pacienteId },
      }, tx);
      return antecedente;
    });
  }

  async getHceParcial(citaId: string) {
    const cita = await this.prisma.cita.findUnique({
      where: { id: citaId },
      select: {
        id: true, pacienteId: true, especialistaId: true,
        consultaHCE: {
          select: {
            id: true,
            signosVitales: { orderBy: { fecha: 'desc' } },
          },
        },
      },
    });

    if (!cita) throw new NotFoundException('Cita no encontrada');

    const [alergias, antecedentes, problemasActivos] = await Promise.all([
      this.prisma.alergia.findMany({
        where: { pacienteId: cita.pacienteId, activa: true },
      }),
      this.prisma.antecedente.findMany({
        where: { pacienteId: cita.pacienteId },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.prisma.problemaActivo.findMany({
        where: { pacienteId: cita.pacienteId, estado: 'ACTIVO' },
      }),
    ]);

    return {
      consultaId: cita.consultaHCE?.id,
      signosVitales: cita.consultaHCE?.signosVitales || [],
      alergias,
      antecedentes,
      problemasActivos,
    };
  }

  /**
   * Finaliza el triaje de una cita:
   * - Si la cita no está EN_ESPERA, la pasa a EN_ESPERA (el portero pudo no haberlo hecho).
   * - Notifica al especialista de que el paciente está listo.
   */
  async finalizarTriaje(citaId: string, userId: string) {
    const cita = await this.prisma.cita.findUnique({
      where: { id: citaId },
      include: {
        paciente: { select: { id: true, nombres: true, apellidos: true } },
        especialista: { select: { usuarioId: true } },
        consultaHCE: { select: { _count: { select: { signosVitales: true } } } },
      },
    });
    if (!cita) throw new NotFoundException('Cita no encontrada');

    if (cita.fecha.toISOString().slice(0, 10) !== fechaHoyEc() ||
        !['PENDIENTE', 'CONFIRMADA', 'EN_ESPERA'].includes(cita.estado)) {
      throw new BadRequestException('Solo se puede finalizar el triaje de una cita de hoy pendiente, confirmada o en espera');
    }

    if (cita.estado !== 'EN_ESPERA') {
      await this.prisma.cita.update({
        where: { id: citaId, estado: cita.estado },
        data: { estado: 'EN_ESPERA' },
      });
    }

    await this.auditoriaService.registrar({
      usuarioId: userId,
      accion: 'FINALIZAR_TRIAJE',
      entidad: 'Cita',
      entidadId: citaId,
      detalle: {
        pacienteId: cita.pacienteId,
        estadoAnterior: cita.estado,
        signosRegistrados: cita.consultaHCE?._count?.signosVitales ?? 0,
      },
    });

    // Notificar al especialista
    const especialistaUsuarioId = cita.especialista.usuarioId;
    if (especialistaUsuarioId) {
      const pacienteNombre = `${cita.paciente.nombres} ${cita.paciente.apellidos}`;
      await this.notificacionesService.crear({
        usuarioId: especialistaUsuarioId,
        tipo: TIPO_NOTIFICACION.TRIAGE_COMPLETADO,
        titulo: 'Paciente listo en triaje',
        mensaje: `${pacienteNombre} completó el triaje para su cita de ${cita.horaInicio}.`,
        refId: cita.pacienteId,
        refTipo: 'paciente',
      });
    }

    return { ok: true, estado: 'EN_ESPERA' };
  }
}
