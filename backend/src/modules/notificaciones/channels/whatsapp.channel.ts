import { Injectable, Logger } from '@nestjs/common';
import { WhatsappService } from '../whatsapp/whatsapp.service';
import {
  INotificationChannel,
  INotificacionParams,
  CitaConfirmacionData,
  InasistenciaData,
  RecordatorioData,
  ResultadoConfirmacion,
} from '../interfaces/notification-channel.interface';

@Injectable()
export class WhatsAppChannel implements INotificationChannel {
  readonly name = 'whatsapp';
  private readonly logger = new Logger(WhatsAppChannel.name);

  constructor(private whatsappService: WhatsappService) {}

  async enviarConfirmacionCita(contact: string, data: CitaConfirmacionData): Promise<ResultadoConfirmacion> {
    const resultado: { simulated?: boolean; messages?: { id?: string }[] } =
      await this.whatsappService.enviarConfirmacionCita(contact, data);
    if (resultado?.simulated) return 'SIMULADA';
    return resultado?.messages?.some(({ id }) => Boolean(id)) ? 'ACEPTADA' : 'NO_ENVIADA';
  }

  async notificarInasistencia(contact: string, data: InasistenciaData) {
    return this.whatsappService.notificarInasistencia(contact, data);
  }

  async enviarRecordatorio(_contact: string, _data: RecordatorioData) {
    return { skipped: true, reason: 'WhatsApp no tiene template de recordatorio' };
  }

  async enviar(params: INotificacionParams): Promise<void> {
    this.logger.log(`Enviando WhatsApp a usuario ${params.usuarioId}: ${params.titulo}`);
  }
}
