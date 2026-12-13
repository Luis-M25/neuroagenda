import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../../common/prisma.service';
import { NotificacionesService, TIPO_NOTIFICACION } from '../notificaciones.service';
import { LIMITE_INASISTENCIAS } from '../../citas/services/domain/inasistencias';

/**
 * Cada hora: detecta pacientes que alcanzaron el límite de inasistencias en
 * una especialidad y avisa a admisión y a los especialistas responsables para
 * que decidan si se cancela el protocolo.
 */
@Injectable()
export class ProtocoloCriticoScheduler {
  private readonly logger = new Logger(ProtocoloCriticoScheduler.name);

  constructor(
    private prisma: PrismaService,
    private notificaciones: NotificacionesService,
  ) {}

  @Cron('0 * * * *')
  async verificarProtocolosCriticos() {
    const inasistencias = await this.prisma.inasistenciaPorEspecialidad.findMany({
      where: { contador: { gte: LIMITE_INASISTENCIAS } },
      include: {
        paciente: { select: { id: true, nombres: true, apellidos: true, numeroIdentificacion: true } },
      },
    });
    if (inasistencias.length === 0) return;

    const admins = await this.prisma.usuario.findMany({
      where: { rol: { in: ['ADMIN', 'ADMISION_PRINCIPAL', 'ADMISION'] }, activo: true },
      select: { id: true },
    });

    for (const ina of inasistencias) {
      const destinatarios = new Map(admins.map((admin) => [admin.id, admin.id]));
      const faltas = await this.prisma.cita.findMany({
        where: { pacienteId: ina.pacienteId, especialidad: ina.especialidad, estado: 'NO_ASISTIO' },
        select: { especialistaId: true },
        distinct: ['especialistaId'],
      });
      const especialistas = await this.prisma.especialista.findMany({
        where: { id: { in: faltas.map((falta) => falta.especialistaId) } },
        select: { usuarioId: true },
      });
      for (const especialista of especialistas) destinatarios.set(especialista.usuarioId, especialista.usuarioId);

      const pacienteNombre = `${ina.paciente.nombres} ${ina.paciente.apellidos}`;
      for (const usuarioId of destinatarios.values()) {
        const ya = await this.notificaciones.existeReciente({
          usuarioId,
          tipo: TIPO_NOTIFICACION.PROTOCOLO_CRITICO,
          refId: ina.pacienteId,
          desdeHoras: 24,
        });
        if (ya) continue;

        await this.notificaciones.crear({
          usuarioId,
          tipo: TIPO_NOTIFICACION.PROTOCOLO_CRITICO,
          titulo: 'Paciente con inasistencias repetidas',
          mensaje: `${pacienteNombre} acumula ${ina.contador} inasistencias en ${ina.especialidad}. ¿Desea cancelar el protocolo de citas de este paciente?`,
          refId: ina.paciente.id,
          refTipo: 'paciente',
        });
        this.logger.log(`Notificacion PROTOCOLO_CRITICO para usuario ${usuarioId}, inasistencia ${ina.id}`);
      }
    }
  }
}
