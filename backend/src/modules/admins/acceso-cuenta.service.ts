import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { PermisosService } from '../permisos/permisos.service';
import {
  accesoDe, bloqueoDeAcceso, puedeAsignarRoles, ROLES_DE_ACCESO, rolesDeCuenta, type Actor,
} from './acceso-cuenta';

const camposPermiso = { clave: true, nombre: true, categoria: true } as const;
const orden = [{ categoria: 'asc' as const }, { nombre: 'asc' as const }];

/** Lo que el formulario de cuentas necesita para mostrar y elegir qué podrá hacer una cuenta. */
@Injectable()
export class AccesoCuentaService {
  constructor(private readonly prisma: PrismaService, private readonly permisos: PermisosService) {}

  async consultar(actor: Actor, cuentaId?: string) {
    const [roles, catalogo, actual] = await Promise.all([
      this.prisma.rol.findMany({
        where: { clave: { in: [...ROLES_DE_ACCESO] }, activo: true },
        select: { clave: true, permisos: { select: { permiso: { select: { clave: true } } } } },
      }),
      this.prisma.permiso.findMany({ select: camposPermiso, orderBy: orden }),
      cuentaId ? this.cuentaActual(cuentaId) : undefined,
    ]);
    const detalle = (claves: string[]) => catalogo.filter((permiso) => claves.includes(permiso.clave));

    const opciones = ROLES_DE_ACCESO.flatMap((clave) => {
      const rol = roles.find((existente) => existente.clave === clave);
      if (!rol) return [];
      const accesoTotal = clave === 'ADMIN';
      return [{ clave, accesoTotal, permisos: accesoTotal ? catalogo : detalle(rol.permisos.map(({ permiso }) => permiso.clave)) }];
    });

    return {
      bloqueo: bloqueoDeAcceso(actor, actual),
      puedeEditarRoles: puedeAsignarRoles(actor),
      opciones,
      actual: actual ? { acceso: actual.acceso, permisos: detalle(actual.permisos) } : null,
    };
  }

  private async cuentaActual(id: string) {
    const cuenta = await this.prisma.usuario.findUnique({ where: { id }, select: { rol: true, roles: rolesDeCuenta } });
    if (!cuenta || !['ADMISION_PRINCIPAL', 'ADMISION'].includes(cuenta.rol)) {
      throw new NotFoundException('Admin no encontrado');
    }
    // Una cuenta desactivada no tiene permisos efectivos, pero hay que mostrar los que recuperará.
    const { permisos } = await this.permisos.efectivos(id, { aunqueEsteInactiva: true });
    return { id, acceso: accesoDe(cuenta), permisos };
  }
}
