import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '../../../common/config.service';

@Injectable()
export class WhatsappService {
  private readonly logger = new Logger(WhatsappService.name);
  private readonly maxRetries: number;
  private readonly retryIntervalMs: number;
  private readonly apiUrl = `https://graph.facebook.com/${process.env.WHATSAPP_API_VERSION || 'v22.0'}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  constructor(
    private httpService: HttpService,
    private configService: ConfigService,
  ) {
    this.maxRetries = this.configService.notifications.whatsapp.maxRetries;
    this.retryIntervalMs = this.configService.notifications.whatsapp.retryIntervalMs;
  }

  async sendTemplate(to: string, templateName: string, params: Record<string, string>, reintentos = this.maxRetries, referencia?: string) {
    if (!process.env.WHATSAPP_ACCESS_TOKEN) {
      this.logger.log(`[WHATSAPP SIMULADO] template: ${templateName}`);
      return { simulated: true };
    }

    const body = {
      messaging_product: 'whatsapp',
      ...(referencia ? { biz_opaque_callback_data: referencia } : {}),
      to: to.replace(/^\+/, ''),
      type: 'template',
      template: {
        name: templateName,
        language: { code: 'es' },
        components: [{
          type: 'body',
          parameters: Object.entries(params).map(([_, value]) => ({
            type: 'text',
            text: value,
          })),
        }],
      },
    };

    let lastError: Error | null = null;
    for (let attempt = 0; attempt <= reintentos; attempt++) {
      try {
        const response = await this.httpService.axiosRef.post(this.apiUrl, body, {
          timeout: 8000,
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
            'Content-Type': 'application/json',
          },
        });
        return response.data;
      } catch (error) {
        lastError = error;
        this.logger.warn(`WhatsApp attempt ${attempt + 1}/${reintentos + 1} failed`);
        if (attempt < reintentos) {
          await new Promise((r) => setTimeout(r, this.retryIntervalMs));
        }
      }
    }
    this.logger.warn('No se pudo entregar el mensaje a la API de WhatsApp');
    throw lastError;
  }

  async enviarConfirmacionCita(pacienteTelefono: string, data: {
    paciente: string;
    especialista: string;
    especialidad: string;
    fecha: string;
    hora: string;
    lugar: string;
  }, referencia?: string) {
    return this.sendTemplate(pacienteTelefono, 'cita_confirmacion', {
      paciente: data.paciente,
      especialista: data.especialista,
      especialidad: data.especialidad,
      fecha: data.fecha,
      hora: data.hora,
      lugar: data.lugar,
    }, 0, referencia);
  }

  async notificarInasistencia(adminTelefono: string, data: {
    paciente: string;
    especialidad: string;
    contador: number;
    severidad: string;
  }) {
    return this.sendTemplate(adminTelefono, 'notificacion_inasistencia', {
      paciente: data.paciente,
      especialidad: data.especialidad,
      contador: data.contador.toString(),
      severidad: data.severidad,
    });
  }
}
