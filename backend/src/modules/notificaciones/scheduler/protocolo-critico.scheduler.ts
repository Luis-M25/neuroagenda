import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PrismaService } from '../../../common/prisma.service';
import { NotificacionesService } from '../notificaciones.service';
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

  @Cron('0 * * * *', { waitForCompletion: true })
  async verificarProtocolosCriticos() {
    const inasistencias = await this.prisma.inasistenciaPorEspecialidad.findMany({
      where: { contador: { gte: LIMITE_INASISTENCIAS }, notificacionEnviada: false },
      select: { id: true },
    });
    for (const { id } of inasistencias) {
      try {
        await this.notificaciones.avisarProtocoloCritico(id);
      } catch {
        this.logger.warn('No se pudo registrar un aviso de protocolo crítico; se reintentará');
      }
    }
  }
}
