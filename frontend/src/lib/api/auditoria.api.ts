import { apiClient } from './client';
import type { FiltrosAuditoria, HistorialRegistro, PaginaAuditoria } from '@/types/auditoria';

export const registrosApi = {
  listar: (filtros: FiltrosAuditoria, signal?: AbortSignal) => {
    const query = new URLSearchParams();
    for (const [clave, valor] of Object.entries(filtros)) if (valor) query.set(clave, String(valor));
    return apiClient<PaginaAuditoria>(`/auditoria?${query.toString()}`, { signal, cache: 'no-store' });
  },
  acciones: () => apiClient<string[]>('/auditoria/acciones'),
  /** Datos completos de un registro y sus cambios, del más antiguo al más reciente. */
  registro: (entidad: string, id: string, signal?: AbortSignal) =>
    apiClient<HistorialRegistro>(`/auditoria/registro/${encodeURIComponent(entidad)}/${encodeURIComponent(id)}`, { signal, cache: 'no-store' }),
};
