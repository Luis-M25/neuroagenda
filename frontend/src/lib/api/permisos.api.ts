import { apiClient } from './client';

export interface PermisoSummary {
  id: string;
  clave: string;
  nombre: string;
  descripcion: string | null;
  categoria: string | null;
}

export const permisosApi = {
  listar: () => apiClient<PermisoSummary[]>('/permisos'),
  mios: () => apiClient<{ roles: string[]; permisos: string[] }>('/permisos/me'),
};
