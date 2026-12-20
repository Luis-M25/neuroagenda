import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { parseEcDate } from '../../common/utils/date-ec.utils';
import { CreateFeriadoDto } from './dto/create-feriado.dto';
import { transaccionAgenda } from '../citas/services/domain/cita-transaction';
import { exigirSinCitasPendientes } from '../especialistas/bloqueo-grupal-citas';
import type { Prisma } from '../../generated/prisma/client';

@Injectable()
export class FeriadosService {
  constructor(
    private prisma: PrismaService,
    private auditoriaService: AuditoriaService,
  ) {}

  async findAll() {
    return this.prisma.feriado.findMany({
      orderBy: { fecha: 'asc' },
    });
  }

  async create(dto: CreateFeriadoDto, usuarioId: string) {
    const dia = dto.fecha.slice(0, 10);
    const activo = dto.activo ?? true;
    const { feriado, canceladas } = await transaccionAgenda(this.prisma, async (tx) => {
      await this.exigirFechaLibre(tx, dia);
      const canceladas = activo ? await this.exigirDiaSinCitas(tx, dia, dto) : [];
      const feriado = await tx.feriado.create({ data: { fecha: parseEcDate(dia), nombre: dto.nombre, activo } });
      return { feriado, canceladas };
    });

    await this.auditoriaService.registrar({
      usuarioId,
      accion: 'CREAR_FERIADO',
      entidad: 'Feriado',
      entidadId: feriado.id,
      detalle: { fecha: dto.fecha, nombre: dto.nombre, ...this.detalleCanceladas(canceladas, dto) },
    });

    return feriado;
  }

  async update(id: string, dto: Partial<CreateFeriadoDto>, usuarioId: string) {
    const { updated, canceladas } = await transaccionAgenda(this.prisma, async (tx) => {
      const feriado = await tx.feriado.findUnique({ where: { id } });
      if (!feriado) throw new NotFoundException('Feriado no encontrado');

      const data: any = {};
      if (dto.fecha) data.fecha = parseEcDate(dto.fecha.slice(0, 10));
      if (dto.nombre !== undefined) data.nombre = dto.nombre;
      if (dto.activo !== undefined) data.activo = dto.activo;

      // Solo hay que revisar la agenda cuando el feriado pasa a bloquear un día que antes no bloqueaba.
      const anterior = feriado.fecha.toISOString().slice(0, 10);
      const dia = dto.fecha?.slice(0, 10) ?? anterior;
      if (dia !== anterior) await this.exigirFechaLibre(tx, dia);
      const bloqueaOtroDia = (dto.activo ?? feriado.activo) && (!feriado.activo || dia !== anterior);
      const canceladas = bloqueaOtroDia
        ? await this.exigirDiaSinCitas(tx, dia, { ...dto, nombre: dto.nombre ?? feriado.nombre })
        : [];
      return { updated: await tx.feriado.update({ where: { id }, data }), canceladas };
    });

    await this.auditoriaService.registrar({
      usuarioId,
      accion: 'ACTUALIZAR_FERIADO',
      entidad: 'Feriado',
      entidadId: id,
      detalle: { ...dto, ...this.detalleCanceladas(canceladas, dto) },
    });

    return updated;
  }

  async remove(id: string, usuarioId: string) {
    await this.prisma.feriado.findUnique({ where: { id } });
    await this.prisma.feriado.delete({ where: { id } });

    await this.auditoriaService.registrar({
      usuarioId,
      accion: 'ELIMINAR_FERIADO',
      entidad: 'Feriado',
      entidadId: id,
    });

    return { message: 'Feriado eliminado' };
  }

  private async exigirFechaLibre(tx: Prisma.TransactionClient, dia: string) {
    const existe = await tx.feriado.findUnique({ where: { fecha: parseEcDate(dia) }, select: { id: true } });
    if (existe) throw new ConflictException('Ya existe un feriado en esa fecha');
  }

  private exigirDiaSinCitas(tx: Prisma.TransactionClient, dia: string, dto: Partial<CreateFeriadoDto>) {
    return exigirSinCitasPendientes(tx, undefined, { desde: dia, hasta: dia }, {
      cancelarCitas: dto.cancelarCitas === true, motivo: dto.motivo, campoMotivo: 'motivo', origen: `Feriado ${dto.nombre}`,
    });
  }

  private detalleCanceladas(citaIds: string[], dto: Partial<CreateFeriadoDto>) {
    return citaIds.length ? { citasCanceladas: citaIds.length, citaIds, motivo: dto.motivo?.trim() } : {};
  }
}
