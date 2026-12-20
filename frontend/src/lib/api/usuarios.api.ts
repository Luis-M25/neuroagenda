import { apiClient } from './client';

const rutaUsuario = (id: string) => `/usuarios/${encodeURIComponent(id)}`;

export const usuariosApi = {
  cambiarEstado: (id: string, activo: boolean, resolucion?: { cancelarCitas?: boolean; motivo?: string }) =>
    apiClient<{ id: string; activo: boolean }>(`${rutaUsuario(id)}/disable`, {
      method: 'PATCH', body: JSON.stringify({ ...resolucion, disable: !activo }),
    }),
  restablecerPassword: (id: string, password: string) =>
    apiClient<{ ok: boolean }>(`${rutaUsuario(id)}/reset-password`, {
      method: 'POST', body: JSON.stringify({ password }),
    }),
};
