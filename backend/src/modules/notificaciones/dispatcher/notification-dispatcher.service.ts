import { Injectable, Logger } from '@nestjs/common';
import {
  INotificationChannel,
  CitaConfirmacionData,
  InasistenciaData,
  RecordatorioData,
  ResultadoConfirmacion,
} from '../interfaces/notification-channel.interface';

@Injectable()
export class NotificationDispatcher {
  private readonly logger = new Logger(NotificationDispatcher.name);
  private readonly channels: INotificationChannel[] = [];

  registerChannel(channel: INotificationChannel): void {
    this.channels.push(channel);
    this.logger.log(`Channel registered: ${channel.name}`);
  }

  async dispatchConfirmacion(contactos: { whatsapp?: string | null; email?: string }, data: CitaConfirmacionData) {
    const [whatsapp, email] = await Promise.all([
      this.confirmarPorCanal('whatsapp', contactos.whatsapp, data),
      this.confirmarPorCanal('email', contactos.email, data),
    ]);
    return { whatsapp, email };
  }

  private async confirmarPorCanal(
    nombre: 'whatsapp' | 'email',
    contacto: string | null | undefined,
    data: CitaConfirmacionData,
  ): Promise<ResultadoConfirmacion | undefined> {
    if (contacto === undefined) return undefined;
    if (!contacto) return 'SIN_CONTACTO';
    const canal = this.channels.find((item) => item.name === nombre);
    if (!canal) return 'NO_ENVIADA';
    try {
      return await canal.enviarConfirmacionCita(contacto, data);
    } catch {
      this.logger.warn(`El canal ${nombre} no aceptó una confirmación de cita`);
      return 'NO_ENVIADA';
    }
  }

  async dispatchInasistencia(adminContact: string, data: InasistenciaData): Promise<void> {
    for (const channel of this.channels) {
      try {
        await channel.notificarInasistencia(adminContact, data);
      } catch (err) {
        this.logger.error(`Channel ${channel.name} failed for inasistencia`, err);
      }
    }
  }

  /** Envía el aviso de inasistencia solo por correo (el contacto es un email, no un teléfono). */
  async enviarCorreoInasistencia(email: string, data: InasistenciaData): Promise<void> {
    const emailChannel = this.channels.find((channel) => channel.name === 'email');
    if (!emailChannel) return;
    try {
      await emailChannel.notificarInasistencia(email, data);
    } catch (err) {
      this.logger.error('Channel email failed for inasistencia', err);
    }
  }

  async dispatchRecordatorio(contact: string, data: RecordatorioData): Promise<void> {
    for (const channel of this.channels) {
      try {
        await channel.enviarRecordatorio(contact, data);
      } catch (err) {
        this.logger.error(`Channel ${channel.name} failed for recordatorio`, err);
      }
    }
  }
}
