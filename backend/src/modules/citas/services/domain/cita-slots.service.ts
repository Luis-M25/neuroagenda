import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../common/prisma.service';
import { fechaHoyEc, rangoDiasAgenda } from '../../../../common/utils/date-ec.utils';
import { alcanceCitas, citaOperativa, type ActorCitas } from '../../citas-acceso';

@Injectable()
export class CitaSlotsService {
  constructor(private prisma: PrismaService) {}

  async getCitasDelDia(actor: ActorCitas) {
    const fecha = fechaHoyEc();

    const citas = await this.prisma.cita.findMany({
      where: {
        fecha: rangoDiasAgenda(fecha),
        AND: [alcanceCitas(actor), { estado: { not: 'REAGENDADA' } }, { NOT: { estado: 'CANCELADA', slotLiberado: true } }],
      },
      select: citaOperativa,
      orderBy: [{ horaInicio: 'asc' }],
    });

    return {
      fecha,
      total: citas.length,
      pendientes: citas.filter(c => c.estado === 'PENDIENTE').length,
      confirmadas: citas.filter(c => c.estado === 'CONFIRMADA').length,
      atendiendo: citas.filter(c => c.estado === 'EN_ATENCION').length,
      atendidas: citas.filter(c => c.estado === 'ATENDIDA').length,
      noAsistieron: citas.filter(c => c.estado === 'NO_ASISTIO').length,
      citas,
    };
  }
}
