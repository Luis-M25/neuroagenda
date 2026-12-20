import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { esConflictoDeEscritura, esDuplicado } from '../../common/errores-prisma';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { MedicamentoCatalogoDto } from './dto/medicamento-catalogo.dto';
import { claveMedicamento, datosPublicosMedicamento, medicamentoSelect, normalizarCantidad } from './medicamento-catalogo.datos';

export interface ActorMedicamentos {
  sub: string;
  rol?: string;
  roles?: string[];
}

@Injectable()
export class MedicamentosCatalogoService {
  constructor(private prisma: PrismaService, private auditoria: AuditoriaService) {}

  private roles(actor: ActorMedicamentos) {
    return new Set([actor.rol, ...(actor.roles ?? [])]);
  }

  private esAdmision(actor: ActorMedicamentos) {
    const roles = this.roles(actor);
    return roles.has('ADMISION') || roles.has('ADMISION_PRINCIPAL');
  }

  private exigirAdmision(actor: ActorMedicamentos) {
    if (!this.esAdmision(actor)) throw new ForbiddenException('Solo admisión administra esta configuración');
  }

  async listarPropios(actor: ActorMedicamentos) {
    if (!this.roles(actor).has('ESPECIALISTA')) throw new ForbiddenException();
    const especialista = await this.prisma.especialista.findUnique({
      where: { usuarioId: actor.sub },
      select: { especialidadRelacion: { select: { activo: true } } },
    });
    const especialidad = especialista?.especialidadRelacion;
    if (!especialidad?.activo) throw new ForbiddenException('No tiene una especialidad activa asignada');
    return { items: await this.listar(true) };
  }

  listarAdministracion(actor: ActorMedicamentos) {
    this.exigirAdmision(actor);
    return this.listar();
  }

  private async listar(soloActivos = false) {
    const items = await this.prisma.medicamentoCatalogo.findMany({
      where: soloActivos ? { activo: true } : undefined,
      select: medicamentoSelect,
      orderBy: [{ medicamento: 'asc' }, { concentracion: 'asc' }, { id: 'asc' }],
    });
    return items.map(datosPublicosMedicamento);
  }

  async guardar(actor: ActorMedicamentos, dto: MedicamentoCatalogoDto, id?: string) {
    this.exigirAdmision(actor);
    const data = {
      medicamento: dto.medicamento.trim(),
      formaFarmaceutica: dto.formaFarmaceutica.trim(), concentracion: dto.concentracion.trim(),
      via: dto.via.trim(), cantidad: normalizarCantidad(dto.cantidad),
    };
    const clave = claveMedicamento(data);
    return this.escribir(async (tx) => {
      const anterior = id ? await tx.medicamentoCatalogo.findUniqueOrThrow({ where: { id } }) : null;
      const item = id
        ? await tx.medicamentoCatalogo.update({
          where: { id },
          data: { ...data, clave: anterior && claveMedicamento(anterior) === clave ? anterior.clave : clave }, select: medicamentoSelect,
        })
        : await tx.medicamentoCatalogo.create({
          data: { ...data, clave }, select: medicamentoSelect,
        });
      await this.auditarMedicamento(tx, actor, item.id, id ? 'EDITAR_MEDICAMENTO' : 'CREAR_MEDICAMENTO');
      return datosPublicosMedicamento(item);
    });
  }

  async cambiarEstado(actor: ActorMedicamentos, id: string, activo: boolean) {
    this.exigirAdmision(actor);
    return this.escribir(async (tx) => {
      const item = await tx.medicamentoCatalogo.update({
        where: { id }, data: { activo }, select: medicamentoSelect,
      });
      await this.auditarMedicamento(tx, actor, id, 'CAMBIAR_ESTADO_MEDICAMENTO', { activo });
      return datosPublicosMedicamento(item);
    });
  }

  private auditarMedicamento(
    tx: Prisma.TransactionClient, actor: ActorMedicamentos, id: string,
    accion: string, detalle?: { activo: boolean },
  ) {
    return this.auditoria.registrar({
      usuarioId: actor.sub, accion, entidad: 'MedicamentoCatalogo', entidadId: id, detalle,
    }, tx);
  }

  private async escribir<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(operation, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (esDuplicado(error)) throw new ConflictException('Ya existe un medicamento con esos datos en el catálogo');
      if (esConflictoDeEscritura(error)) throw new ConflictException('El catálogo cambió. Vuelva a intentar.');
      if (error instanceof Prisma.PrismaClientKnownRequestError && (error.code === 'P2003' || error.code === 'P2025')) {
        throw new NotFoundException('Medicamento o especialidad no encontrados');
      }
      throw error;
    }
  }
}
