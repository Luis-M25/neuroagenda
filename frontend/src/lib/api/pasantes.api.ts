import { apiClient } from './client';

export interface DatosPasante {
  nombres: string;
  apellidos: string;
  tipoIdentificacion: 'CEDULA' | 'PASAPORTE';
  numeroIdentificacion: string;
}

export interface Pasante extends DatosPasante {
  id: string;
}

const porEspecialista = (id: string) => `/pasantes/especialista/${encodeURIComponent(id)}`;
const porId = (id: string) => `/pasantes/${encodeURIComponent(id)}`;

export const pasantesApi = {
  listar: (especialistaId: string, signal?: AbortSignal) =>
    apiClient<Pasante[]>(porEspecialista(especialistaId), { signal, cache: 'no-store' }),
  crear: (especialistaId: string, datos: DatosPasante) =>
    apiClient<Pasante>(porEspecialista(especialistaId), { method: 'POST', body: JSON.stringify(datos) }),
  editar: (id: string, datos: DatosPasante) =>
    apiClient<Pasante>(porId(id), { method: 'PATCH', body: JSON.stringify(datos) }),
  desactivar: (id: string) => apiClient<void>(porId(id), { method: 'DELETE' }),
};
