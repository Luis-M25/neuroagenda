import { Injectable, Logger } from '@nestjs/common';
import type { Notificacion } from '../../generated/prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { fechaHoyEc, rangoDiasAgenda } from '../../common/utils/date-ec.utils';
import { admisionResponsable, ESTADOS_PROTOCOLO_PENDIENTE, LIMITE_INASISTENCIAS } from '../citas/services/domain/inasistencias';
import { NotificacionesGateway } from './websocket/notificaciones.gateway';
import { NotificationDispatcher } from './dispatcher/notification-dispatcher.service';

export const TIPO_NOTIFICACION = {
  HCE_PENDIENTE: 'HCE_PENDIENTE',
  CITA_VENCIDA: 'CITA_VENCIDA',
  TRIAGE_COMPLETADO: 'TRIAGE_COMPLETADO',
  INASISTENCIA_CRITICA: 'INASISTENCIA_CRITICA',
  PROTOCOLO_CRITICO: 'PROTOCOLO_CRITICO',
} as const;

export interface CrearNotificacionParams {
  usuarioId: string;
  tipo: string;
  titulo: string;
  mensaje: string;
  refId?: string;
  refTipo?: string; // "cita" | "consulta" | "paciente"
}

@Injectable()
export class NotificacionesService {
  private readonly logger = new Logger(NotificacionesService.name);

  constructor(
    private prisma: PrismaService,
    private gateway: NotificacionesGateway,
    private dispatcher: NotificationDispatcher,
  ) {}

  /** Crea una notificación persistente y la emite por WebSocket al usuario. */
  async crear(params: CrearNotificacionParams) {
    const notificacion = await this.prisma.notificacion.create({
      data: {
        usuarioId: params.usuarioId,
        tipo: params.tipo,
        titulo: params.titulo,
        mensaje: params.mensaje,
        refId: params.refId,
        refTipo: params.refTipo,
      },
    });
    this.emitir(notificacion);
    return notificacion;
  }

  private emitir(notificacion: Notificacion) {
    try {
      this.gateway.emitToUser(notificacion.usuarioId, 'notificacion:nueva', notificacion);
    } catch {
      this.logger.warn('No se pudo emitir WS notificacion:nueva');
    }
  }

  async avisarProtocoloCritico(id: string, especialistaActual?: string): Promise<boolean> {
    const avisos = await this.prisma.$transaction(async (tx) => {
      const falta = await tx.inasistenciaPorEspecialidad.findUnique({
        where: { id },
        include: { paciente: { select: { nombres: true, apellidos: true } } },
      });
      if (!falta || falta.contador < LIMITE_INASISTENCIAS || falta.notificacionEnviada) return [];

      const pacienteYEspecialidad = { pacienteId: falta.pacienteId, especialidad: falta.especialidad };
      const faltasDelCiclo = await tx.cita.findMany({
        where: { ...pacienteYEspecialidad, estado: 'NO_ASISTIO' },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        take: falta.contador,
        select: { especialista: { select: { usuarioId: true } } },
      });
      const especialistas = faltasDelCiclo.map((cita) => cita.especialista.usuarioId);
      if (especialistaActual) especialistas.push(especialistaActual);
      const destinatarios = await tx.usuario.findMany({
        where: {
          activo: true,
          OR: [
            admisionResponsable,
            { id: { in: especialistas } },
            { especialista: { citas: { some: {
              ...pacienteYEspecialidad,
              estado: { in: ESTADOS_PROTOCOLO_PENDIENTE },
              fecha: { gte: rangoDiasAgenda(fechaHoyEc()).gte },
            } } } },
          ],
        },
        select: { id: true },
      });
      if (!destinatarios.length) return [];

      // La cancelación solo se habilita si los avisos quedaron guardados en esta transacción.
      const marcada = await tx.inasistenciaPorEspecialidad.updateMany({
        where: { id, contador: falta.contador, ultimaInasistencia: falta.ultimaInasistencia, notificacionEnviada: false },
        data: { notificacionEnviada: true },
      });
      if (!marcada.count) return [];
      const nombre = `${falta.paciente.nombres} ${falta.paciente.apellidos}`;
      return tx.notificacion.createManyAndReturn({
        data: destinatarios.map((usuario) => ({
          usuarioId: usuario.id, tipo: TIPO_NOTIFICACION.PROTOCOLO_CRITICO,
          titulo: 'Revisar continuidad del protocolo',
          mensaje: `${nombre} acumula ${falta.contador} inasistencias en ${falta.especialidad}.`,
          refId: falta.pacienteId, refTipo: 'paciente',
        })),
      });
    });

    for (const aviso of avisos) this.emitir(aviso);
    return avisos.length > 0;
  }

  /** Crea la notificación para todos los usuarios de admisión (ADMISION_PRINCIPAL + ADMISION). */
  async crearParaAdmision(params: Omit<CrearNotificacionParams, 'usuarioId'>) {
    const admins = await this.prisma.usuario.findMany({
      where: { rol: { in: ['ADMISION_PRINCIPAL', 'ADMISION'] }, activo: true },
      select: { id: true },
    });
    const results = [];
    for (const admin of admins) {
      results.push(await this.crear({ ...params, usuarioId: admin.id }));
    }
    return results;
  }

  /** Evita duplicados: ¿ya existe una notificación igual (mismo tipo+ref+usuario) reciente? */
  async existeReciente(params: { usuarioId: string; tipo: string; refId?: string; desdeHoras?: number }) {
    const desde = new Date(Date.now() - (params.desdeHoras ?? 24) * 3600_000);
    const count = await this.prisma.notificacion.count({
      where: {
        usuarioId: params.usuarioId,
        tipo: params.tipo,
        refId: params.refId ?? undefined,
        createdAt: { gte: desde },
      },
    });
    return count > 0;
  }

  async listar(usuarioId: string, limite = 20) {
    return this.prisma.notificacion.findMany({
      where: { usuarioId },
      orderBy: { createdAt: 'desc' },
      take: limite,
    });
  }

  async contarNoLeidas(usuarioId: string) {
    return this.prisma.notificacion.count({
      where: { usuarioId, leida: false },
    });
  }

  async marcarLeida(id: string, usuarioId: string) {
    return this.prisma.notificacion.updateMany({
      where: { id, usuarioId },
      data: { leida: true },
    });
  }

  async marcarTodasLeidas(usuarioId: string) {
    return this.prisma.notificacion.updateMany({
      where: { usuarioId, leida: false },
      data: { leida: true },
    });
  }
}
