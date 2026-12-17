import { ForbiddenException } from '@nestjs/common';

/** Roles que se pueden elegir al crear o editar una cuenta de administración o admisión. */
export const ROLES_DE_ACCESO = ['ADMISION', 'ADMIN'] as const;
export type RolDeAcceso = (typeof ROLES_DE_ACCESO)[number];

/** Lo que hoy puede hacer la cuenta: uno de los roles elegibles, la principal o una combinación propia. */
export type AccesoCuenta = RolDeAcceso | 'PRINCIPAL' | 'PERSONALIZADO';

const ROLES_TOTALES = ['ADMIN', 'ADMISION_PRINCIPAL'];

export interface Actor {
  sub: string;
  rol?: string;
  roles?: string[];
  permisos?: string[];
}

export const rolesDeCuenta = {
  select: { rol: { select: { clave: true, activo: true, sustituyePermisos: true } } },
} as const;

interface CuentaConRoles {
  rol: string;
  roles?: { rol: { clave: string; activo: boolean; sustituyePermisos: boolean } }[];
}

export function accesoDe({ rol, roles = [] }: CuentaConRoles): AccesoCuenta {
  if (rol === 'ADMISION_PRINCIPAL') return 'PRINCIPAL';
  const activos = roles.map((asignado) => asignado.rol).filter((asignado) => asignado.activo);
  if (activos.some(({ clave, sustituyePermisos }) => !sustituyePermisos && ROLES_TOTALES.includes(clave))) return 'ADMIN';
  const soloAdmision = activos.length === 1 && activos[0].clave === 'ADMISION' && !activos[0].sustituyePermisos;
  return soloAdmision ? 'ADMISION' : 'PERSONALIZADO';
}

const tieneAccesoTotal = (actor: Actor) =>
  [actor.rol, ...(actor.roles ?? [])].some((rol) => !!rol && ROLES_TOTALES.includes(rol));

export const puedeAsignarRoles = (actor: Actor) =>
  tieneAccesoTotal(actor) && !!actor.permisos?.includes('gestionar_permisos');

export function exigirAsignarRoles(actor: Actor) {
  if (!puedeAsignarRoles(actor)) {
    throw new ForbiddenException('Solo quien gestiona los permisos puede elegir el acceso de una cuenta');
  }
}

/** Una cuenta con acceso total no la puede modificar ni eliminar quien no lo tiene. */
export function exigirCuentaModificable(actor: Actor, acceso: AccesoCuenta) {
  if ((acceso === 'ADMIN' || acceso === 'PRINCIPAL') && !tieneAccesoTotal(actor)) {
    throw new ForbiddenException('Solo un administrador puede modificar una cuenta con acceso total');
  }
}

/** Motivo por el que el actor no puede cambiar el acceso de la cuenta (`null` si puede). */
export function bloqueoDeAcceso(actor: Actor, cuenta?: { id: string; acceso: AccesoCuenta }): string | null {
  if (cuenta?.acceso === 'PRINCIPAL') return 'El administrador principal conserva siempre el acceso total.';
  if (cuenta && cuenta.id === actor.sub) return 'No puede cambiar el acceso de su propia cuenta.';
  if (!puedeAsignarRoles(actor)) return 'Solo quien gestiona los permisos puede cambiar el acceso.';
  return null;
}
