import { Injectable } from '@nestjs/common';
import type { EstadoConfirmacionCita } from '../../../generated/prisma/client';
import { PrismaService } from '../../../common/prisma.service';

type EventoWhatsapp = { id: string; status: string; biz_opaque_callback_data?: unknown; timestamp?: unknown };

function extraerEstados(payload: unknown): EventoWhatsapp[] {
  if (!payload || typeof payload !== 'object' || !('entry' in payload) || !Array.isArray(payload.entry)) return [];
  const eventos: EventoWhatsapp[] = [];
  for (const entrada of payload.entry) {
    if (!Array.isArray(entrada?.changes)) continue;
    for (const cambio of entrada.changes) {
      if (!Array.isArray(cambio?.value?.statuses)) continue;
      for (const evento of cambio.value.statuses) {
        if (typeof evento?.id === 'string' && evento.id.length > 0 && evento.id.length <= 512
          && typeof evento.status === 'string') eventos.push(evento);
      }
    }
  }
  return eventos;
}

@Injectable()
export class WhatsappEstadosService {
  constructor(private readonly prisma: PrismaService) {}

  async registrar(payload: unknown) {
    for (const evento of extraerEstados(payload)) await this.registrarEstado(evento);
  }

  private async registrarEstado(evento: EventoWhatsapp) {
    let estado: EstadoConfirmacionCita;
    let anteriores: EstadoConfirmacionCita[];
    switch (evento.status) {
      case 'delivered':
      case 'read':
        estado = 'ENTREGADA';
        anteriores = ['PENDIENTE', 'ENVIANDO', 'ACEPTADA', 'NO_ENVIADA'];
        break;
      case 'sent':
        estado = 'ACEPTADA';
        anteriores = ['PENDIENTE', 'ENVIANDO'];
        break;
      case 'failed':
        estado = 'NO_ENVIADA';
        anteriores = ['PENDIENTE', 'ENVIANDO', 'ACEPTADA'];
        break;
      default:
        return;
    }
    const referencia = typeof evento.biz_opaque_callback_data === 'string'
      ? /^([a-z0-9]{20,40}):([1-9]\d?)$/.exec(evento.biz_opaque_callback_data) : null;
    const segundos = typeof evento.timestamp === 'string' && /^\d{1,11}$/.test(evento.timestamp)
      ? Number(evento.timestamp) : 0;
    const entregadaEn = estado === 'ENTREGADA' ? (segundos ? new Date(segundos * 1000) : new Date()) : undefined;
    await this.prisma.$transaction(async (tx) => {
      const fila = await tx.confirmacionCita.findFirst({
        where: {
          canal: 'WHATSAPP', estado: { in: anteriores },
          OR: [{ proveedorId: evento.id }, ...(referencia
            ? [{ id: referencia[1], intentos: Number(referencia[2]), proveedorId: null }]
            : [])],
        },
        select: { id: true, citaId: true, intentos: true },
      });
      if (!fila) return;
      const resultado = await tx.confirmacionCita.updateMany({
        where: {
          id: fila.id, estado: { in: anteriores },
          OR: [{ proveedorId: evento.id }, { proveedorId: null, intentos: fila.intentos }],
        },
        data: { estado, proveedorId: evento.id, entregadaEn },
      });
      if (resultado.count && estado !== 'NO_ENVIADA') {
        await tx.cita.update({ where: { id: fila.citaId }, data: { whatsappEnviado: true } });
      }
    });
  }
}
