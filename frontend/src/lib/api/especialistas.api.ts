import { apiClient } from './client';
import type { Especialista, BloqueoGrupal, UsuarioConEspecialista } from '@/types/api';

/** Datos de un bloqueo grupal de especialistas. `cancelarCitas` cancela las citas del rango con el motivo dado. */
export interface DatosBloqueoGrupal {
  nombre: string;
  descripcion?: string;
  fechaInicio: string;
  fechaFin?: string;
  especialistaIds: string[];
  cancelarCitas?: boolean;
}

/** Cambio de estado; `cancelarCitas` cancela con `motivo` las citas que lo impidan. */
export interface DatosEstado {
  estado: NonNullable<Especialista['estado']>;
  fechaInicioSuspension?: string;
  fechaFinSuspension?: string;
  motivo?: string;
  cancelarCitas?: boolean;
}

export const especialistasApi = {
  getAll: (params?: { activo?: boolean; especialidad?: string }) => {
    const query = new URLSearchParams();
    if (params?.activo !== undefined) query.set('activo', String(params.activo));
    if (params?.especialidad) query.set('especialidad', params.especialidad);
    const qs = query.toString();
    return apiClient<UsuarioConEspecialista[]>(`/especialistas${qs ? '?' + qs : ''}`);
  },
  getById: (id: string) => apiClient<Especialista>(`/especialistas/${id}`),
  findByIdentificacion: (numero: string) => apiClient<Especialista>(`/especialistas/identificacion/${numero}`),
  validarIdentificacion: (tipoIdentificacion: string, numeroIdentificacion: string, signal: AbortSignal) =>
    apiClient<void>('/especialistas/validar-identificacion', {
      method: 'POST',
      body: JSON.stringify({ tipoIdentificacion, numeroIdentificacion }),
      signal,
    }),
  getEspecialidades: () => apiClient<string[]>('/especialistas/especialidades'),
  create: (data: Partial<Especialista>) =>
    apiClient<Especialista>('/especialistas', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: Partial<Especialista>) =>
    apiClient<Especialista>(`/especialistas/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  updateEstado: (id: string, data: DatosEstado) =>
    apiClient<Especialista>(`/especialistas/${id}/estado`, { method: 'PATCH', body: JSON.stringify(data) }),
  cambiarEstadoGrupal: (ids: string[], data: DatosEstado) =>
    apiClient<{ actualizados: number }>('/especialistas/estado', { method: 'PATCH', body: JSON.stringify({ ...data, ids }) }),
  createBloqueoGrupal: (data: Partial<DatosBloqueoGrupal>) =>
    apiClient<BloqueoGrupal>('/especialistas/bloqueo-grupal', { method: 'POST', body: JSON.stringify(data) }),
  updateBloqueoGrupal: (id: string, data: Partial<DatosBloqueoGrupal>) =>
    apiClient<BloqueoGrupal>(`/especialistas/bloqueo-grupal/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteBloqueoGrupal: (id: string) =>
    apiClient<void>(`/especialistas/bloqueo-grupal/${id}`, { method: 'DELETE' }),
  getAllBloqueos: () =>
    apiClient<BloqueoGrupal[]>('/especialistas/bloqueo-grupal'),
};
