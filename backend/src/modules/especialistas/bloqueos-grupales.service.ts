import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { transaccionAgenda } from '../citas/services/domain/cita-transaction';
import type { Prisma } from '../../generated/prisma/client';
import { exigirSinCitasPendientes } from './bloqueo-grupal-citas';
import type { BloqueoGrupalDto } from './dto/bloqueo-grupal.dto';

const CON_ESPECIALISTAS = {
  especialistas: { include: { especialista: { select: { id: true, nombres: true, apellidos: true } } } },
} as const;

const fechaCivil = (fecha: string) => new Date(`${fecha}T00:00:00.000Z`);

@Injectable()
export class BloqueosGrupalesService {
  constructor(
    private prisma: PrismaService,
    private auditoriaService: AuditoriaService,
  ) {}

  findAll() {
    return this.prisma.bloqueoGrupal.findMany({ orderBy: { createdAt: 'desc' }, include: CON_ESPECIALISTAS });
  }

  create(dto: BloqueoGrupalDto, usuarioId: string) {
    return this.guardar(dto, usuarioId);
  }

  async update(id: string, dto: BloqueoGrupalDto, usuarioId: string) {
    return this.guardar(dto, usuarioId, id);
  }

  async remove(id: string, usuarioId: string) {
    await this.prisma.$transaction(async (tx) => {
      const anterior = await this.exigirExistente(tx, id);
      await tx.bloqueoGrupal.delete({ where: { id } });
      await this.auditoriaService.registrar({
        usuarioId, accion: 'ELIMINAR_BLOQUEO_GRUPAL', entidad: 'BloqueoGrupal', entidadId: id,
        detalle: { especialistaIds: anterior.especialistas.map((e) => e.especialistaId) },
      }, tx);
    });
    return { message: 'Bloqueo eliminado correctamente' };
  }

  private async exigirExistente(tx: Prisma.TransactionClient, id: string) {
    const bloqueo = await tx.bloqueoGrupal.findUnique({
      where: { id }, select: { id: true, especialistas: { select: { especialistaId: true } } },
    });
    if (!bloqueo) throw new NotFoundException('Bloqueo no encontrado');
    return bloqueo;
  }

  /** Crear y editar comparten la regla: la comprobación de citas y la escritura son una sola transacción. */
  private guardar(dto: BloqueoGrupalDto, usuarioId: string, id?: string) {
    if (dto.fechaFin && dto.fechaFin < dto.fechaInicio) {
      throw new BadRequestException({ message: 'La fecha fin no puede ser anterior a la fecha inicio', field: 'fechaFin' });
    }
    const datos = {
      nombre: dto.nombre,
      descripcion: dto.descripcion ?? null,
      fechaInicio: fechaCivil(dto.fechaInicio),
      fechaFin: dto.fechaFin ? fechaCivil(dto.fechaFin) : null,
    };
    const especialistas = { create: dto.especialistaIds.map((especialistaId) => ({ especialistaId })) };

    return transaccionAgenda(this.prisma, async (tx) => {
      const anterior = id ? await this.exigirExistente(tx, id) : undefined;
      const canceladas = await exigirSinCitasPendientes(
        tx,
        dto.especialistaIds,
        { desde: dto.fechaInicio, hasta: dto.fechaFin },
        { cancelarCitas: dto.cancelarCitas, motivo: dto.descripcion, campoMotivo: 'descripcion' },
      );
      const bloqueo = id
        ? await tx.bloqueoGrupal.update({
          where: { id },
          data: { ...datos, especialistas: { deleteMany: {}, ...especialistas } },
          include: CON_ESPECIALISTAS,
        })
        : await tx.bloqueoGrupal.create({ data: { ...datos, especialistas }, include: CON_ESPECIALISTAS });

      await this.auditoriaService.registrar({
        usuarioId,
        accion: id ? 'ACTUALIZAR_BLOQUEO_GRUPAL' : 'CREAR_BLOQUEO_GRUPAL',
        entidad: 'BloqueoGrupal',
        entidadId: bloqueo.id,
        motivo: dto.descripcion?.trim() || undefined,
        ...(anterior && {
          antes: { especialistaIds: anterior.especialistas?.map((e) => e.especialistaId) },
          despues: { especialistaIds: dto.especialistaIds },
        }),
        detalle: {
          nombre: dto.nombre, especialistaIds: dto.especialistaIds,
          citasCanceladas: canceladas.length, citaIds: canceladas,
        },
      }, tx);
      return bloqueo;
    });
  }
}
