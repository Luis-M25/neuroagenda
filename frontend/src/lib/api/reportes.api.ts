import { apiClient, authenticatedFetch } from './client';
import type {
  AnaliticaDiagnosticos, DemografiaSeleccion, DimensionDemografica, FiltrosAnalitica, OpcionDiagnostico, OpcionesAnalitica, PestañaDiagnostica, RegistroAnalitica,
} from '@/types/diagnosticos-analitica';
import type { DashboardData } from '@/types/api';
import type {
  AsistenciaPacienteReporte,
  AsistenciasFiltros,
  CitasPorEspecialistaReporte,
  FiltrosDiagnosticosReporte,
  OpcionesDiagnosticosReporte,
  DiagnosticoPacienteReporte,
  PacienteConHc,
  PacientesPorDiagnosticoReporte,
  RegistroHcFiltros,
  RegistroHcReporte,
  ReporteNoAsistidos,
  ReportePaginado,
  ResumenDiagnosticosReporte,
  ResumenHcPaciente,
  TipoCsvReporte,
} from '@/types/reportes';

function buildQuery(params?: object): string {
  const query = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && (value !== '' || key === 'variante')) {
      query.set(key, String(value));
    }
  });
  return query.toString();
}

function getFilename(disposition: string | null, fallback: string): string {
  if (!disposition) return fallback;
  const utf8 = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8?.[1]) return decodeURIComponent(utf8[1]);
  const regular = disposition.match(/filename="?([^"]+)"?/i);
  return regular?.[1] || fallback;
}

interface DownloadedFile {
  filename: string;
  headers: Headers;
}

async function fetchAuthenticatedFile(path: string, fallbackFilename: string): Promise<DownloadedFile> {
  const response = await authenticatedFetch(path);
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    throw new Error(payload?.message || 'No se pudo descargar el archivo');
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const filename = getFilename(response.headers.get('Content-Disposition'), fallbackFilename);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
  return { filename, headers: response.headers };
}

export const reportesApi = {
  getDashboard: (params?: Record<string, string>) => {
    const query = buildQuery(params);
    return apiClient<DashboardData>(`/reportes/dashboard${query ? `?${query}` : ''}`);
  },

  getNoAsistidos: (params?: Record<string, string>) => {
    const query = buildQuery(params);
    return apiClient<ReporteNoAsistidos[]>(`/reportes/no-asistidos${query ? `?${query}` : ''}`);
  },

  getCitasPorEspecialista: (params?: Record<string, string>) => {
    const query = buildQuery(params);
    return apiClient<CitasPorEspecialistaReporte[]>(
      `/reportes/citas-por-especialista${query ? `?${query}` : ''}`,
    );
  },

  getAsistenciasPorPaciente: (params: AsistenciasFiltros = {}) => {
    const query = buildQuery(params);
    return apiClient<ReportePaginado<AsistenciaPacienteReporte>>(
      `/reportes/asistencias-por-paciente${query ? `?${query}` : ''}`,
    );
  },

  descargarAsistenciasPacientePdf: async (
    pacienteId: string,
    identificacion: string,
    params?: Omit<AsistenciasFiltros, 'page' | 'limit' | 'pacienteId'>,
  ) => {
    const query = buildQuery(params);
    return fetchAuthenticatedFile(
      `/reportes/asistencias-por-paciente/${encodeURIComponent(pacienteId)}/pdf${query ? `?${query}` : ''}`,
      `Asistencias_${identificacion}_${new Date().toISOString().split('T')[0]}.pdf`,
    );
  },

  getRegistroHistoriasClinicas: (params: RegistroHcFiltros = {}, signal?: AbortSignal) => {
    const query = buildQuery(params);
    return apiClient<ReportePaginado<RegistroHcReporte>>(
      `/reportes/historias-clinicas${query ? `?${query}` : ''}`, { signal },
    );
  },

  getDiagnosticosPorPaciente: (
    pacienteId: string, params: { fechaInicio: string; fechaFin: string; page: number }, signal?: AbortSignal,
  ) => apiClient<ReportePaginado<DiagnosticoPacienteReporte>>(
    `/reportes/diagnosticos-por-paciente/${encodeURIComponent(pacienteId)}?${buildQuery(params)}`, { signal, cache: 'no-store' },
  ),

  getOpcionesDiagnosticos: (params: Pick<FiltrosDiagnosticosReporte, 'fechaInicio' | 'fechaFin'>, signal?: AbortSignal) =>
    apiClient<OpcionesDiagnosticosReporte>(`/reportes/diagnosticos/opciones?${buildQuery(params)}`, { signal, cache: 'no-store' }),

  getResumenDiagnosticos: (params: FiltrosDiagnosticosReporte, signal?: AbortSignal) =>
    apiClient<ResumenDiagnosticosReporte>(`/reportes/diagnosticos/resumen?${buildQuery(params)}`, { signal, cache: 'no-store' }),

  getAnaliticaDiagnosticos: (filtros: FiltrosAnalitica, signal?: AbortSignal) =>
    apiClient<AnaliticaDiagnosticos>(`/reportes/diagnosticos/resumen?${buildQuery({ ...filtros, modo: 'analitica' })}`, { signal, cache: 'no-store' }),

  getDemografiaDiagnosticos: (filtros: FiltrosAnalitica, signal?: AbortSignal) =>
    apiClient<DemografiaSeleccion>(`/reportes/diagnosticos/resumen?${buildQuery({ ...filtros, modo: 'demografia' })}`, { signal, cache: 'no-store' }),

  getFiltrosAnalitica: (rango: Pick<FiltrosAnalitica, 'fechaInicio' | 'fechaFin'>, signal?: AbortSignal) =>
    apiClient<OpcionesAnalitica>(`/reportes/diagnosticos/opciones?${buildQuery({ ...rango, vista: 'filtros' })}`, { signal, cache: 'no-store' }),

  buscarDiagnosticosReporte: (
    filtros: Pick<FiltrosAnalitica, 'fechaInicio' | 'fechaFin' | 'sistemaFiltro'>, q: string, signal?: AbortSignal,
  ) => apiClient<OpcionDiagnostico[]>(
    `/reportes/diagnosticos/opciones?${buildQuery({ ...filtros, q, vista: 'buscar' })}`, { signal, cache: 'no-store' },
  ),

  getRegistrosAnalitica: (filtros: FiltrosAnalitica & { page: number; limit: number }, signal?: AbortSignal) =>
    apiClient<ReportePaginado<RegistroAnalitica>>(
      `/reportes/diagnosticos/pacientes?${buildQuery({ ...filtros, vista: 'registros' })}`, { signal, cache: 'no-store' },
    ),

  getPacientesAnalitica: (filtros: FiltrosAnalitica & { page: number; limit: number }, signal?: AbortSignal) =>
    apiClient<PacientesPorDiagnosticoReporte>(
      `/reportes/diagnosticos/pacientes?${buildQuery({ ...filtros, modo: 'analitica' })}`, { signal, cache: 'no-store' },
    ),

  exportarAnalitica: (
    filtros: FiltrosAnalitica, formato: 'pdf' | 'csv', contexto: PestañaDiagnostica, buscarTabla: string, dimensionDemografica?: DimensionDemografica,
  ) =>
    fetchAuthenticatedFile(
      `/reportes/diagnosticos/pdf?${buildQuery({ ...filtros, formato, contexto, buscarTabla, dimensionDemografica, vista: 'analitica' })}`,
      `Diagnosticos_${filtros.fechaInicio}_${filtros.fechaFin}.${formato}`,
    ),

  getPacientesPorDiagnostico: (
    params: FiltrosDiagnosticosReporte & { page: number },
    signal?: AbortSignal,
  ) => apiClient<PacientesPorDiagnosticoReporte>(
    `/reportes/diagnosticos/pacientes?${buildQuery(params)}`, { signal, cache: 'no-store' },
  ),

  descargarDiagnosticosPdf: (params: { fechaInicio: string; fechaFin: string; pacienteId?: string }) =>
    fetchAuthenticatedFile(
      `/reportes/diagnosticos/pdf?${buildQuery(params)}`,
      `Diagnosticos_${params.fechaInicio}_${params.fechaFin}.pdf`,
    ),

  descargarRegistroHcPacientePdf: async (
    pacienteId: string,
    identificacion: string,
    params?: Omit<RegistroHcFiltros, 'page' | 'limit' | 'pacienteId'>,
  ) => {
    const query = buildQuery(params);
    return fetchAuthenticatedFile(
      `/reportes/historias-clinicas/paciente/${encodeURIComponent(pacienteId)}/registro-pdf${query ? `?${query}` : ''}`,
      `Registro_HC_${identificacion}_${new Date().toISOString().split('T')[0]}.pdf`,
    );
  },

  buscarPacientesConHc: (q: string, limit = 15, signal?: AbortSignal) => {
    const query = buildQuery({ q, limit });
    return apiClient<PacienteConHc[]>(`/reportes/historias-clinicas/pacientes?${query}`, { signal });
  },

  getResumenHcPaciente: (pacienteId: string) =>
    apiClient<ResumenHcPaciente>(
      `/reportes/historias-clinicas/paciente/${encodeURIComponent(pacienteId)}/resumen`,
    ),

  descargarHcPacienteZip: async (pacienteId: string, identificacion: string) => {
    const result = await fetchAuthenticatedFile(
      `/reportes/historias-clinicas/paciente/${encodeURIComponent(pacienteId)}/zip`,
      `HC_${identificacion}_${new Date().toISOString().split('T')[0]}.zip`,
    );
    return {
      incluidas: Number(result.headers.get('X-HC-Incluidas') || 0),
      excluidas: Number(result.headers.get('X-HC-Excluidas') || 0),
      noDisponibles: Number(result.headers.get('X-HC-No-Disponibles') || 0),
    };
  },

  descargarHcPacientePdfUnificado: async (pacienteId: string, identificacion: string) => {
    const result = await fetchAuthenticatedFile(
      `/reportes/historias-clinicas/paciente/${encodeURIComponent(pacienteId)}/pdf`,
      `HC_Unificada_${identificacion}_${new Date().toISOString().split('T')[0]}.pdf`,
    );
    return {
      incluidas: Number(result.headers.get('X-HC-Incluidas') || 0),
      excluidas: Number(result.headers.get('X-HC-Excluidas') || 0),
      noDisponibles: Number(result.headers.get('X-HC-No-Disponibles') || 0),
    };
  },

  exportarCsv: async (tipo: TipoCsvReporte, params?: Record<string, unknown>) => {
    const query = buildQuery({ tipo, ...params });
    return fetchAuthenticatedFile(
      `/reportes/exportar-csv?${query}`,
      `${tipo}-${new Date().toISOString().split('T')[0]}.csv`,
    );
  },
};
