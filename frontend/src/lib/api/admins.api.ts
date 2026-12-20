import { apiClient } from './client';
import type { Admin, Portero } from '@/types/api';
import type { AccesoDeCuentas } from '@/types/admin';

export interface AuditorUser {
  id: string;
  email: string;
  nombres?: string;
  apellidos?: string;
  numeroIdentificacion?: string;
  activo?: boolean;
  createdAt?: string;
}

export const adminsApi = {
  getAll: () => apiClient<Admin[]>('/admins'),
  getAcceso: (cuentaId?: string) =>
    apiClient<AccesoDeCuentas>(`/admins/acceso${cuentaId ? `?cuentaId=${encodeURIComponent(cuentaId)}` : ''}`),
  getById: (id: string) => apiClient<Admin>(`/admins/${id}`),
  create: (data: Partial<Admin>) =>
    apiClient<Admin>('/admins', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: Partial<Admin>) =>
    apiClient<Admin>(`/admins/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  remove: (id: string) =>
    apiClient<void>(`/admins/${id}`, { method: 'DELETE' }),
  getAllPorteros: () => apiClient<Portero[]>('/admins/porteros'),
  createPortero: (data: { nombres: string; apellidos: string; email: string; password: string; numeroIdentificacion: string }) =>
    apiClient<Portero>('/admins/porteros', { method: 'POST', body: JSON.stringify(data) }),
  removePortero: (id: string) =>
    apiClient<void>(`/admins/porteros/${id}`, { method: 'DELETE' }),
  getAllAuditores: () => apiClient<AuditorUser[]>('/admins/auditores'),
  createAuditor: (data: { nombres: string; apellidos: string; email: string; password: string; numeroIdentificacion: string }) =>
    apiClient<AuditorUser>('/admins/auditores', { method: 'POST', body: JSON.stringify(data) }),
  removeAuditor: (id: string) =>
    apiClient<void>(`/admins/auditores/${id}`, { method: 'DELETE' }),
  getAllEnfermeros: () => apiClient<AuditorUser[]>('/admins/enfermeros'),
  createEnfermero: (data: { nombres: string; apellidos: string; email: string; password: string; numeroIdentificacion: string }) =>
    apiClient<AuditorUser>('/admins/enfermeros', { method: 'POST', body: JSON.stringify(data) }),
  removeEnfermero: (id: string) =>
    apiClient<void>(`/admins/enfermeros/${id}`, { method: 'DELETE' }),
};
