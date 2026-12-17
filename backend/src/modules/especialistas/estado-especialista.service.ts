import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { fechaHoyEc, parseEcDate } from '../../common/utils/date-ec.utils';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { transaccionAgenda } from '../citas/services/domain/cita-transaction';
import { exigirSinCitasPendientes, type PeriodoBloqueo } from './bloqueo-grupal-citas';
import type { UpdateEspecialistaEstadoDto } from './dto/update-especialista-estado.dto';

/** Días en que el nuevo estado impide atender; `null` si el especialista vuelve a estar habilitado. */
function periodoSinAtencion(dto: UpdateEspecialistaEstadoDto): PeriodoBloqueo | null {
  if (dto.estado === 'HABILITADO') return null;
  if (dto.estado === 'DESHABILITADO') return { desde: fechaHoyEc() };
  const desde = dto.fechaInicioSuspension ?? fechaHoyEc();
  const hasta = dto.fechaFinSuspension;
  if (hasta && hasta < desde) {
    throw new BadRequestException({ message: 'La fecha fin no puede ser anterior a la fecha inicio', field: 'fechaFinSuspension' });
  }
  return { desde, hasta };
}

@Injectable()
export class EstadoEspecialistaService {
  constructor(
    private prisma: PrismaService,
    private auditoriaService: AuditoriaService,
  ) {}

  /** Cambia el estado de uno o varios especialistas (por id de usuario): se aplica a todos o a ninguno. */
  async cambiar(usuarioIds: string[], dto: UpdateEspecialistaEstadoDto, actorId: string) {
    const ids = [...new Set(usuarioIds)];
    const periodo = periodoSinAtencion(dto);
    const suspendido = dto.estado === 'SUSPENDIDO_TEMPORAL';
    const data = {
      estado: dto.estado,
      fechaInicioSuspension: suspendido && periodo ? parseEcDate(periodo.desde) : null,
      fechaFinSuspension: suspendido && periodo?.hasta ? new Date(periodo.hasta) : null,
    };

    await transaccionAgenda(this.prisma, async (tx) => {
      const especialistas = await tx.especialista.findMany({
        where: { usuarioId: { in: ids } },
        select: { id: true, usuarioId: true, estado: true },
      });
      if (especialistas.length !== ids.length) throw new NotFoundException('Especialista no encontrado');

      const canceladas = periodo ? await exigirSinCitasPendientes(
        tx,
        especialistas.map((e) => e.id),
        periodo,
        { cancelarCitas: dto.cancelarCitas, motivo: dto.motivo, campoMotivo: 'motivo' },
      ) : [];

      await tx.especialista.updateMany({ where: { usuarioId: { in: ids } }, data });
      for (const especialista of especialistas) {
        await this.auditoriaService.registrar({
          usuarioId: actorId,
          accion: 'CAMBIAR_ESTADO_ESPECIALISTA',
          entidad: 'Especialista',
          entidadId: especialista.usuarioId,
          motivo: dto.motivo?.trim() || undefined,
          antes: { estado: especialista.estado },
          despues: { estado: dto.estado },
          detalle: {
            estadoAnterior: especialista.estado, nuevoEstado: dto.estado, motivo: dto.motivo?.trim(),
            citasCanceladas: canceladas.length, citaIds: canceladas,
          },
        }, tx);
      }
    });
  }
}
