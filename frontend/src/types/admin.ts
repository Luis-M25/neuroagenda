export type RolDeAcceso = 'ADMISION' | 'ADMIN';
export type AccesoCuenta = RolDeAcceso | 'PRINCIPAL' | 'PERSONALIZADO';

export interface PermisoDeCuenta {
  clave: string;
  nombre: string;
  categoria: string | null;
}

export interface AccesoDeCuentas {
  /** Motivo por el que no se puede cambiar el acceso; `null` si se puede. */
  bloqueo: string | null;
  puedeEditarRoles: boolean;
  opciones: { clave: RolDeAcceso; accesoTotal: boolean; permisos: PermisoDeCuenta[] }[];
  actual: { acceso: AccesoCuenta; permisos: PermisoDeCuenta[] } | null;
}

export interface Admin {
  acceso?: AccesoCuenta;
  rolAcceso?: AccesoCuenta;
  id: string;
  email: string;
  rol?: string;
  activo?: boolean;
  administracion?: { nombres?: string; apellidos?: string; telefono?: string };
  nombre?: string;
  nombres?: string;
  apellidos?: string;
  tipoIdentificacion?: string;
  numeroIdentificacion?: string;
  telefono?: string;
  direccion?: string;
}

export interface Portero {
  id: string;
  email: string;
  nombres?: string;
  apellidos?: string;
  numeroIdentificacion?: string;
  activo?: boolean;
}
