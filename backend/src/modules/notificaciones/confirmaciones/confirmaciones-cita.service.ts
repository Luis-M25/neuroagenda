import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { Prisma, type EstadoConfirmacionCita } from '../../../generated/prisma/client';
import { PrismaService } from '../../../common/prisma.service';
import { parseEcDate } from '../../../common/utils/date-ec.utils';
import { timeToMinutes } from '../../../common/utils/time.utils';
import { telefonoWhatsapp } from '../../../common/utils/telefono.utils';
import { NotificationDispatcher } from '../dispatcher/notification-dispatcher.service';
import type { RespuestaConfirmacion } from '../interfaces/notification-channel.interface';

const maxIntentos = 3;
const esperaMinimaMs = 60_000;
const reservaEnvioMs = 2 * esperaMinimaMs;
const vigenciaMs = 24 * 60 * esperaMinimaMs;
const estadosPorEnviar: EstadoConfirmacionCita[] = ['PENDIENTE', 'ENVIANDO'];
const citaSelect = {
  estado: true, fecha: true, horaInicio: true, especialidad: true, lugar: true,
  paciente: { select: { nombres: true, apellidos: true, telefono: true } },
  especialista: { select: { nombres: true, apellidos: true } },
} satisfies Prisma.CitaSelect;
type Confirmacion = Prisma.ConfirmacionCitaGetPayload<{ include: { cita: { select: typeof citaSelect } } }>;

@Injectable()
export class ConfirmacionesCitaService {
  private readonly logger = new Logger(ConfirmacionesCitaService.name);

  constructor(private readonly prisma: PrismaService, private readonly dispatcher: NotificationDispatcher) {}

  @Cron('*/15 * * * * *', { waitForCompletion: true })
  async procesarPendientes(ahora = new Date()) {
    const candidatas = await this.prisma.confirmacionCita.findMany({
      where: { estado: { in: estadosPorEnviar }, proximoIntento: { lte: ahora } },
      orderBy: [{ proximoIntento: 'asc' }, { id: 'asc' }],
      take: 12,
      select: { id: true, intentos: true },
    });
    const resultados = await Promise.allSettled(candidatas.map((fila) => this.procesar(fila, ahora)));
    if (resultados.some(({ status }) => status === 'rejected')) {
      this.logger.warn('No se pudo procesar una confirmación de cita; la reserva permitirá reintentar');
    }
  }

  private async procesar(referencia: { id: string; intentos: number }, ahora: Date) {
    const intento = referencia.intentos + 1;
    const reclamada = await this.prisma.confirmacionCita.updateMany({
      where: { ...referencia, estado: { in: estadosPorEnviar }, proximoIntento: { lte: ahora } },
      data: { estado: 'ENVIANDO', intentos: intento, proximoIntento: new Date(ahora.getTime() + reservaEnvioMs) },
    });
    if (!reclamada.count) return;
    const fila = await this.prisma.confirmacionCita.findUnique({
      where: { id: referencia.id }, include: { cita: { select: citaSelect } },
    });
    if (!fila || fila.intentos !== intento || fila.estado !== 'ENVIANDO') return;

    if (!this.vigente(fila, ahora) || intento > maxIntentos) {
      await this.finalizar(fila, { estado: 'NO_ENVIADA' });
      return;
    }
    const { cita } = fila;
    const whatsapp = fila.canal === 'WHATSAPP';
    const resultado = await this.dispatcher.enviarConfirmacion(
      whatsapp ? 'whatsapp' : 'email',
      whatsapp ? telefonoWhatsapp(cita.paciente.telefono) : fila.correoTemporal,
      {
        paciente: `${cita.paciente.nombres} ${cita.paciente.apellidos}`,
        especialista: `${cita.especialista.nombres} ${cita.especialista.apellidos}`,
        especialidad: cita.especialidad, fecha: cita.fecha.toISOString().slice(0, 10), hora: cita.horaInicio, lugar: cita.lugar,
      },
      whatsapp ? `${fila.id}:${intento}` : undefined,
    );
    const esperaMs = esperaMinimaMs * 5 ** (intento - 1);
    const proximo = new Date(ahora.getTime() + esperaMs);
    if (resultado.estado === 'NO_ENVIADA' && intento < maxIntentos && this.vigente(fila, proximo)) {
      await this.prisma.confirmacionCita.updateMany({
        where: { id: fila.id, intentos: intento, estado: 'ENVIANDO' },
        data: { estado: 'PENDIENTE', proximoIntento: proximo },
      });
    } else {
      await this.finalizar(fila, resultado);
    }
  }

  private vigente(fila: Confirmacion, ahora: Date) {
    const dia = fila.cita.fecha.toISOString().slice(0, 10);
    const empieza = parseEcDate(dia).getTime() + timeToMinutes(fila.cita.horaInicio) * esperaMinimaMs;
    return ['PENDIENTE', 'CONFIRMADA'].includes(fila.cita.estado)
      && ahora.getTime() < Math.min(empieza, fila.createdAt.getTime() + vigenciaMs);
  }

  private async finalizar(fila: Confirmacion, resultado: RespuestaConfirmacion) {
    await this.prisma.$transaction(async (tx) => {
      const finalizada = await tx.confirmacionCita.updateMany({
        where: { id: fila.id, intentos: fila.intentos, estado: 'ENVIANDO' },
        data: { ...resultado, correoTemporal: null },
      });
      if (finalizada.count && fila.canal === 'WHATSAPP' && resultado.estado === 'ACEPTADA') {
        await tx.cita.update({ where: { id: fila.citaId }, data: { whatsappEnviado: true } });
      }
    });
  }
}
