import { apiClient } from './client';

export interface PermisoSummary {
  id: string;
  clave: string;
  nombre: string;
  descripcion: string | null;
  categoria: string | null;
}

export interface RolResumen {
  id: string;
  clave: string;
  nombre: string;
  descripcion: string | null;
  editable: boolean;
}

export interface RolDetalle extends Omit<RolResumen, 'editable'> {
  editable: boolean;
  permisos: PermisoSummary[];
}

export const permisosApi = {
  listar: () => apiClient<PermisoSummary[]>('/permisos'),
  mios: () => apiClient<{ roles: string[]; permisos: string[] }>('/permisos/me'),
  roles: () => apiClient<RolResumen[]>('/permisos/roles'),
  obtenerRol: (id: string) => apiClient<RolDetalle>(`/permisos/roles/${id}`),
  actualizarRol: (id: string, permisoIds: string[]) =>
    apiClient<RolDetalle>(`/permisos/roles/${id}/permisos`, {
      method: 'PUT',
      body: JSON.stringify({ permisoIds }),
    }),
};
