import { Injectable, Logger } from '@nestjs/common';
import { WhatsappService } from '../whatsapp/whatsapp.service';
import {
  INotificationChannel,
  INotificacionParams,
  CitaConfirmacionData,
  InasistenciaData,
  RecordatorioData,
  RespuestaConfirmacion,
} from '../interfaces/notification-channel.interface';

@Injectable()
export class WhatsAppChannel implements INotificationChannel {
  readonly name = 'whatsapp';
  private readonly logger = new Logger(WhatsAppChannel.name);

  constructor(private whatsappService: WhatsappService) {}

  async enviarConfirmacionCita(contact: string, data: CitaConfirmacionData, referencia?: string): Promise<RespuestaConfirmacion> {
    const resultado: { simulated?: boolean; messages?: { id?: string }[] } =
      await this.whatsappService.enviarConfirmacionCita(contact, data, referencia);
    if (resultado?.simulated) return { estado: 'SIMULADA' };
    const proveedorId = resultado?.messages?.find(({ id }) => typeof id === 'string' && id)?.id;
    return proveedorId ? { estado: 'ACEPTADA', proveedorId } : { estado: 'NO_ENVIADA' };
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
