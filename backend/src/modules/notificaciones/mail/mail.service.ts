import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { Transporter } from 'nodemailer';
import { ConfigService } from '../../../common/config.service';
import { html } from '../../../common/utils/html';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;
  private readonly maxRetries: number;
  private readonly retryIntervalMs: number;
  readonly minutesBefore: number;

  constructor(private configService: ConfigService) {
    this.maxRetries = this.configService.notifications.email.maxRetries;
    this.retryIntervalMs = this.configService.notifications.email.retryIntervalMs;
    this.minutesBefore = this.configService.notifications.reminder.minutesBefore;
    if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
      this.transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: parseInt(process.env.SMTP_PORT || '587'),
        secure: process.env.SMTP_PORT === '465',
        connectionTimeout: 8000,
        greetingTimeout: 8000,
        socketTimeout: 12000,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
    }
  }

  async sendMail(
    to: string,
    subject: string,
    contenido: string,
    { formato = 'html', reintentos = this.maxRetries }: { formato?: 'html' | 'text'; reintentos?: number } = {},
  ) {
    if (!this.transporter) {
      this.logger.log('[EMAIL SIMULADO]');
      return { simulated: true, accepted: [] };
    }

    let lastError: Error | null = null;
    for (let attempt = 0; attempt <= reintentos; attempt++) {
      try {
        return await this.transporter.sendMail({
          from: `"Agendamiento Medico" <${process.env.SMTP_USER}>`,
          to,
          subject,
          [formato]: contenido,
        });
      } catch (error) {
        lastError = error;
        this.logger.warn(`Email attempt ${attempt + 1}/${reintentos + 1} failed`);
        if (attempt < reintentos) {
          await new Promise((r) => setTimeout(r, this.retryIntervalMs));
        }
      }
    }
    this.logger.warn('El servidor SMTP no aceptó el mensaje tras los reintentos');
    throw lastError;
  }

  async notificarEspecialista5min(data: {
    to: string;
    pacienteNombre: string;
    hora: string;
    lugar: string;
  }) {
    const contenido = html`
      <h2>Cita proxima</h2>
      <p>Paciente: <strong>${data.pacienteNombre}</strong></p>
      <p>Hora: <strong>${data.hora}</strong></p>
      <p>Lugar: <strong>${data.lugar}</strong></p>
      <p>Su cita comienza en ${this.minutesBefore} minutos.</p>
    `;

    return this.sendMail(data.to, `Su cita es en ${this.minutesBefore} minutos`, contenido.toString());
  }

  async notificarAdminInasistencia(data: {
    to: string;
    paciente: string;
    especialidad: string;
    contador: number;
    severidad: string;
    pacienteId: string;
  }) {
    const colores: Record<string, string> = { BAJA: '🟢', MEDIA: '🟡', ALTA: '🟠', CRITICA: '🔴' };
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3001';

    const contenido = html`
      <h2>${colores[data.severidad] || '🔴'} Alerta de Inasistencia</h2>
      <p>Paciente: <strong>${data.paciente}</strong></p>
      <p>Especialidad: <strong>${data.especialidad}</strong></p>
      <p>Total inasistencias: <strong>${data.contador}</strong></p>
      <p>Severidad: <strong>${data.severidad}</strong></p>
      <br/>
      <a href="${`${frontendUrl}/admin/pacientes/${encodeURIComponent(data.pacienteId)}`}">Ver detalle del paciente</a>
    `;

    return this.sendMail(
      data.to,
      `${colores[data.severidad]} [${data.severidad}] Inasistencia: ${data.paciente} - ${data.especialidad}`,
      contenido.toString(),
    );
  }
}
