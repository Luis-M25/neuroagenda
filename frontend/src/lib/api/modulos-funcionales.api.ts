import { apiClient } from './client';

export interface DatosOcupacionales {
  historialOcupacional?: string | null;
  perfilOcupacional?: string | null;
  ocupacionTexto?: string | null;
  ocupacionEtiquetas?: string[];
  nivelAcademico?: string | null;
  escolaridadTexto?: string | null;
  escolaridadEtiquetas?: string[];
  responsables?: { nombre: string; contacto?: string | null; parentesco?: string | null }[];
}

interface RegistroFuncional<T> {
  grupo: 'NINO' | 'ADULTO';
  version: number;
  updatedAt: string | null;
  datos: T;
  historial?: { version: number; fecha: string | null; datos: T }[];
}

function recurso<T>(ruta: string) {
  const url = (id: string) => `/hce/paciente/${encodeURIComponent(id)}/${ruta}`;
  return {
    consultar: (id: string) => apiClient<RegistroFuncional<T>>(url(id)),
    guardar: (id: string, data: T & { version: number; motivo?: string; agregarEntrada?: boolean }) => apiClient<RegistroFuncional<T>>(url(id), {
      method: 'PUT', body: JSON.stringify(data),
    }),
  };
}

export const historialOcupacionalApi = recurso<DatosOcupacionales>('historial-ocupacional');
export const actividadUnificadaApi = recurso<{ texto?: string }>('actividad-funcional-unificada');
