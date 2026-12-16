import { apiClient, authenticatedFetch } from './client';
import type { Paciente, Consulta, FormConfig } from '@/types/api';

// Descarga de PDFs autenticados (fetch → blob → object URL)
async function descargarPdfAutenticado(path: string, filename: string) {
  const res = await authenticatedFetch(path);
  if (!res.ok) {
    const error = await res.json().catch(() => null);
    throw new Error(error?.message || 'No se pudo descargar el PDF');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

interface ModuloEspecialidad {
  especialidad: string;
  modulos: string[];
}

export interface PacienteConConteo {
  id: string;
  paciente: Paciente;
  totalConsultas: number;
}

interface AntecedenteHCE {
  id: string;
  pacienteId: string;
  ambito: 'PERSONAL' | 'FAMILIAR';
  categoria: string;
  descripcion: string;
  parentesco?: string | null;
  observacion?: string | null;
  fecha?: string | null;
  activo: boolean;
  createdAt: string;
}

export interface HistorialDiagnostico {
  id: string;
  codigo: string;
  sistema: 'CIE10' | 'DSM5';
  estado: 'PRESUNTIVO' | 'DEFINITIVO';
  descripcion: string | null;
  tipo?: string | null;
  fecha: string;
  consultaId: string;
  especialidad: string | null;
  especialista: string | null;
  esMio: boolean;
}

export interface RecetaMedica {
  id: string;
  numeroReceta: number;
  fecha: string;
  indicaciones?: string | null;
  estadoEnfermedad?: string | null;
  diagnostico?: string | null;
  signosAlarma?: string | null;
  recomendacionesNoFarmacologicas?: string | null;
  peso?: string | null;
  talla?: string | null;
  alergias?: string | null;
  validezDias?: number | null;
  firmada: boolean;
  archivoPdfUrl?: string | null;
  hashDocumento?: string | null;
  paciente?: {
    id: string;
    nombres: string;
    apellidos: string;
    numeroIdentificacion?: string | null;
    numeroHistoriaClinica?: string | null;
  } | null;
  items: Array<{
    id?: string;
    medicamento: string;
    presentacion?: string | null;
    formaFarmaceutica?: string | null;
    concentracion?: string | null;
    dosis?: string | null;
    via?: string | null;
    frecuencia?: string | null;
    duracion?: string | null;
    cantidad?: string | null;
    cantidadLetras?: string | null;
    indicaciones?: string | null;
  }>;
  especialista?: { nombres: string; apellidos: string; especialidad: string } | null;
}

export interface RecetasPagina {
  data: RecetaMedica[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CertificadoMedico {
  id: string;
  tipo: 'ASISTENCIA' | 'REPOSO';
  motivo?: string | null;
  observaciones?: string | null;
  diasReposo?: number | null;
  fechaInicio?: string | null;
  fechaFin?: string | null;
  archivoPdfUrl?: string | null;
  createdAt: string;
  especialista?: { nombres: string; apellidos: string; especialidad: string } | null;
}

export interface ConsentimientoHCE {
  id: string;
  pacienteId: string;
  consultaId?: string | null;
  tipo: string;
  titulo: string;
  archivoUrl?: string | null;
  firmado: boolean;
  fechaFirma?: string | null;
  createdAt: string;
}

export interface DerivacionHCE {
  id: string;
  pacienteId: string;
  consultaId?: string | null;
  especialistaOrigenId: string;
  motivo: string;
  prioridad: 'BAJA' | 'MEDIA' | 'ALTA';
  estado: string;
  observacion?: string | null;
  createdAt: string;
  paciente?: { id: string; nombres: string; apellidos: string; numeroIdentificacion: string; telefono?: string } | null;
  especialistaOrigen?: { id: string; nombres: string; apellidos: string; especialidad: string } | null;
  destinos: Array<{
    id: string;
    especialistaId: string;
    especialidad: string;
    estado: string;
    citaId?: string | null;
    especialista?: { id: string; nombres: string; apellidos: string; especialidad: string; sede?: string; consultorioPredeterminado?: string | null } | null;
    cita?: { id: string; fecha: string; horaInicio: string; estado: string } | null;
  }>;
}

export interface HistorialClinico {
  paciente: any;
  antecedentes: { personales: AntecedenteHCE[]; familiares: AntecedenteHCE[] };
  diagnosticos: HistorialDiagnostico[];
  recetas: RecetaMedica[];
  certificados: CertificadoMedico[];
  altas: any[];
  derivaciones: DerivacionHCE[];
  evoluciones: any[];
}

export const hceApi = {
  getPacientes: (especialistaId: string) =>
    apiClient<PacienteConConteo[]>(`/hce/admin/especialista/${especialistaId}/pacientes`),
  getConsulta: (id: string) =>
    apiClient<Consulta>(`/hce/admin/consulta/${id}`),
  getHistorialPaciente: (pacienteId: string, especialistaId?: string) =>
    apiClient<Consulta[]>(`/hce/paciente/${pacienteId}/historial${especialistaId ? `?especialistaId=${especialistaId}` : ''}`),
  getModulos: (especialistaId: string) =>
    apiClient<string[]>(`/hce/admin/especialista/${especialistaId}/modulos`),
  getEspecialidadesModulos: () =>
    apiClient<ModuloEspecialidad[]>(`/hce/admin/especialidades/modulos`),
  updateModulosEspecialidad: (especialidad: string, modulos: { modulo: string; habilitado: boolean; label?: string }[]) =>
    apiClient<ModuloEspecialidad>(`/hce/admin/especialidad/${especialidad}/modulos`, {
      method: 'PATCH',
      body: JSON.stringify({ modulos }),
    }),

  getFormsConfig: (especialidad: string, especialistaId?: string) => {
    const query = especialistaId ? `?especialistaId=${especialistaId}` : '';
    return apiClient<FormConfig>(`/hce/config/${especialidad}${query}`);
  },
  saveFormConfig: (data: Partial<FormConfig>) =>
    apiClient<FormConfig>('/hce/config', { method: 'POST', body: JSON.stringify(data) }),






  // ── Optometría ──
  getOptometria: (consultaId: string) =>
    apiClient<Record<string, unknown> | null>(`/hce/consulta/${consultaId}/optometria`),
  saveOptometria: (consultaId: string, data: Record<string, unknown>) =>
    apiClient<Record<string, unknown>>(`/hce/consulta/${consultaId}/optometria`, {
      method: 'POST', body: JSON.stringify(data),
    }),

  getDiscusionDiagnostica: (consultaId: string) =>
    apiClient<{ diagnosticoClinico?: string; discusionGeneral?: string }>(`/hce/consulta/${consultaId}/discusion-diagnostica`),




  addDiagnostico: (consultaId: string, data: {
    codigoCIE10?: string;
    codigo?: string;
    descripcion: string;
    tipo?: string;
    esPrincipal?: boolean;
    sistema?: 'CIE10' | 'DSM5';
    estado?: 'PRESUNTIVO' | 'DEFINITIVO';
    observacion?: string;
  }) =>
    apiClient<any>(`/hce/consulta/${consultaId}/diagnostico`, { method: 'POST', body: JSON.stringify(data) }),
  getHistorialDiagnosticos: (pacienteId: string) =>
    apiClient<HistorialDiagnostico[]>(`/hce/paciente/${pacienteId}/diagnosticos`),
  getHistorialClinico: (pacienteId: string) =>
    apiClient<HistorialClinico>(`/hce/paciente/${pacienteId}/historial-clinico`),




  // ── Recetas ──
  generarReceta: (consultaId: string, data: {
    password: string;
    indicaciones?: string;
    estadoEnfermedad?: string;
    diagnostico?: string;
    signosAlarma?: string;
    recomendacionesNoFarmacologicas?: string;
    peso?: string;
    talla?: string;
    alergias?: string;
    validezDias?: number;
    items: any[];
  }) =>
    apiClient<RecetaMedica>(`/hce/consulta/${consultaId}/receta`, { method: 'POST', body: JSON.stringify(data) }),
  getRecetasConsulta: (consultaId: string) =>
    apiClient<RecetaMedica[]>(`/hce/consulta/${consultaId}/recetas`),
  getRecetas: (params: { pacienteId?: string; q?: string; desde?: string; hasta?: string; page?: number; limit?: number } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') qs.set(key, String(value));
    });
    const query = qs.toString();
    return apiClient<RecetasPagina>(`/hce/recetas${query ? `?${query}` : ''}`);
  },
  descargarRecetaPdf: (id: string) =>
    descargarPdfAutenticado(`/hce/receta/${id}/pdf`, `Receta_${id}.pdf`),

  // ── Certificados de asistencia / reposo ──
  generarCertificadoMedico: (consultaId: string, data: {
    tipo: 'ASISTENCIA' | 'REPOSO';
    password: string;
    motivo?: string;
    observaciones?: string;
    diasReposo?: number;
    fechaInicio?: string;
    fechaFin?: string;
  }) =>
    apiClient<CertificadoMedico>(`/hce/consulta/${consultaId}/certificado`, { method: 'POST', body: JSON.stringify(data) }),
  descargarCertificadoMedicoPdf: (id: string) =>
    descargarPdfAutenticado(`/hce/certificado-medico/${id}/pdf`, `Certificado_medico_${id}.pdf`),

  // ── Alta por especialidad ──
  darAlta: (pacienteId: string, data: { motivo: string; observacion?: string; especialidad?: string }) =>
    apiClient<any>(`/hce/paciente/${pacienteId}/alta`, { method: 'POST', body: JSON.stringify(data) }),

  // ── Derivaciones ──
  getEspecialistasDerivacion: () =>
    apiClient<Array<{
      id: string;
      nombres: string;
      apellidos: string;
      especialidad: string;
      sede?: string | null;
      consultorioPredeterminado?: string | null;
    }>>('/hce/especialistas-destino'),
  crearDerivacion: (data: {
    pacienteId: string;
    consultaId?: string;
    motivo: string;
    prioridad: 'BAJA' | 'MEDIA' | 'ALTA';
    observacion?: string;
    especialistaIds: string[];
  }) =>
    apiClient<DerivacionHCE>('/hce/derivaciones', { method: 'POST', body: JSON.stringify(data) }),
  getDerivaciones: (filtros?: { estado?: string; prioridad?: string; especialistaId?: string; pacienteId?: string }) => {
    const params = new URLSearchParams();
    if (filtros?.estado) params.set('estado', filtros.estado);
    if (filtros?.prioridad) params.set('prioridad', filtros.prioridad);
    if (filtros?.especialistaId) params.set('especialistaId', filtros.especialistaId);
    if (filtros?.pacienteId) params.set('pacienteId', filtros.pacienteId);
    const qs = params.toString();
    return apiClient<DerivacionHCE[]>(`/hce/derivaciones${qs ? `?${qs}` : ''}`);
  },
  programarDerivacion: (destinoId: string, citaId: string) =>
    apiClient<any>(`/hce/derivacion-destino/${destinoId}/programar`, { method: 'PATCH', body: JSON.stringify({ citaId }) }),

  // ── Privacidad de diagnósticos ──
  getPrivacidadDiagnosticos: () =>
    apiClient<Array<{ especialidad: string; compartirDiagnosticos: boolean }>>('/hce/admin/privacidad-diagnosticos'),
  updatePrivacidadDiagnosticos: (especialidad: string, compartirDiagnosticos: boolean) =>
    apiClient<any>(`/hce/admin/privacidad-diagnosticos/${encodeURIComponent(especialidad)}`, {
      method: 'PATCH', body: JSON.stringify({ compartirDiagnosticos }),
    }),
  addEvolucion: (
    consultaId: string,
    data: { nota: string },
  ) =>
    apiClient<any>(`/hce/consulta/${consultaId}/evolucion`, { method: 'POST', body: JSON.stringify(data) }),
  addSignoVital: (pacienteId: string, data: any) =>
    apiClient<any>(`/hce/paciente/${pacienteId}/signo-vital`, { method: 'POST', body: JSON.stringify(data) }),

  addConsentimiento: (
    consultaId: string,
    data: { tipo: string; titulo: string; firmado?: boolean },
  ) =>
    apiClient<ConsentimientoHCE>(`/hce/consulta/${consultaId}/consentimientos`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  removeConsentimiento: (id: string) =>
    apiClient<void>(`/hce/consentimiento/${id}`, { method: 'DELETE' }),


  addIndicacion: (consultaId: string, data: { tipo: string; descripcion: string }) =>
    apiClient<unknown>(`/hce/consulta/${consultaId}/indicacion`, { method: 'POST', body: JSON.stringify(data) }),




  // ── Descargas PDF (con Authorization) ──
  descargarConsultaPdf: (consultaId: string) =>
    descargarPdfAutenticado(`/hce/consulta/${consultaId}/pdf`, `Consulta_${consultaId}.pdf`),
  descargarDevolucionPdf: (consultaId: string) =>
    descargarPdfAutenticado(`/hce/consulta/${consultaId}/devolucion/pdf`, `Devolucion_${consultaId}.pdf`),

  // ── Alergias ──
  getAlergias: (pacienteId: string) =>
    apiClient<unknown[]>(`/hce/paciente/${pacienteId}/alergias`),
  addAlergia: (pacienteId: string, data: { tipo: string; descripcion: string; gravedad?: string }) =>
    apiClient<unknown>(`/hce/paciente/${pacienteId}/alergias`, { method: 'POST', body: JSON.stringify(data) }),
  removeAlergia: (id: string) =>
    apiClient<void>(`/hce/alergia/${id}`, { method: 'DELETE' }),


};
