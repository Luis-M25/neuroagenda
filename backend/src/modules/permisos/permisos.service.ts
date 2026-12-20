import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { esConflictoDeEscritura } from '../../common/errores-prisma';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';

const rolesProtegidos = ['ADMIN', 'ADMISION_PRINCIPAL'];
const camposPermiso = { id: true, clave: true, nombre: true, descripcion: true, categoria: true } satisfies Prisma.PermisoSelect;

@Injectable()
export class PermisosService {
  constructor(private readonly prisma: PrismaService, private readonly auditoria: AuditoriaService) {}

  async efectivos(usuarioId: string, { aunqueEsteInactiva = false } = {}) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: { rol: true, activo: true, roles: { select: { rol: {
        select: {
          clave: true, activo: true, sustituyePermisos: true,
          permisos: { select: { permiso: { select: { clave: true } } } },
        },
      } } } },
    });
    if (!usuario || (!usuario.activo && !aunqueEsteInactiva)) return { roles: [], permisos: [] };

    const asignados = usuario.roles.map(({ rol }) => rol);
    const funcionales = asignados.filter((rol) => rol.activo && !rol.sustituyePermisos);
    const roles = [...new Set([usuario.rol, ...funcionales.map(({ clave }) => clave)])];
    if (roles.some((rol) => rolesProtegidos.includes(rol))) {
      return { roles, permisos: (await this.prisma.permiso.findMany({ select: { clave: true } })).map(({ clave }) => clave) };
    }
    const individuales = asignados.filter((rol) => rol.sustituyePermisos && rol.activo);
    const fuentes = individuales.length ? individuales : funcionales;
    const permisos = fuentes.flatMap((rol) => rol.permisos.map(({ permiso }) => permiso.clave));
    return { roles, permisos: [...new Set(permisos)] };
  }

  listar() {
    return this.prisma.permiso.findMany({ orderBy: [{ categoria: 'asc' }, { nombre: 'asc' }] });
  }

  async listarRoles() {
    const roles = await this.prisma.rol.findMany({
      where: { activo: true },
      orderBy: { nombre: 'asc' },
      select: { id: true, clave: true, nombre: true, descripcion: true },
    });
    return roles.map((rol) => ({ ...rol, editable: !rolesProtegidos.includes(rol.clave) }));
  }

  async obtenerPermisosPorRol(rolId: string, client: Pick<Prisma.TransactionClient, 'rol'> = this.prisma) {
    const rol = await client.rol.findFirst({
      where: { id: rolId, activo: true },
      select: {
        id: true, clave: true, nombre: true, descripcion: true,
        permisos: { select: { permiso: { select: camposPermiso } } },
      },
    });
    if (!rol) throw new NotFoundException('Rol no encontrado');
    const editable = !rolesProtegidos.includes(rol.clave);
    const permisos = editable ? rol.permisos.map(({ permiso }) => permiso)
      : await this.prisma.permiso.findMany({ select: camposPermiso });
    return { ...rol, editable, permisos };
  }

  async actualizarPermisosRol(rolId: string, permisoIds: string[], actorId: string) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const rol = await this.obtenerPermisosPorRol(rolId, tx);
        if (!rol.editable) throw new ForbiddenException('El rol principal conserva todos sus permisos');
        const permisos = await tx.permiso.findMany({ where: { id: { in: permisoIds } }, select: camposPermiso });
        if (permisos.length !== permisoIds.length) throw new BadRequestException('Hay permisos desconocidos');

        await tx.rolPermiso.deleteMany({ where: { rolId } });
        if (permisos.length > 0) {
          await tx.rolPermiso.createMany({ data: permisos.map(({ id }) => ({ rolId, permisoId: id })) });
        }
        await this.auditoria.registrar({
          usuarioId: actorId, accion: 'ACTUALIZAR_PERMISOS_ROL', entidad: 'Rol', entidadId: rolId,
          antes: { permisos: rol.permisos.map(({ clave }) => clave) },
          despues: { permisos: permisos.map(({ clave }) => clave) },
        }, tx);
        return { ...rol, permisos };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    } catch (error) {
      if (esConflictoDeEscritura(error)) throw new ConflictException('El rol cambió. Actualice la lista y vuelva a intentarlo.');
      throw error;
    }
  }
}
