export interface ReportePaginado<T> {
  total: number;
  page: number;
  limit: number;
  items: T[];
}

export interface CodigoDiagnosticoReporte {
  sistema: 'CIE10' | 'DSM5';
  codigo: string;
  nombre: string | null;
}

export interface ResumenDiagnosticosReporte {
  totalPeriodo: number;
  totalCoincidencias: number;
  diagnosticos: Array<CodigoDiagnosticoReporte & { pacientes: number }>;
  especialidades: Array<{ nombre: string; pacientes: number }>;
  estados: Array<{ nombre: string; pacientes: number }>;
}

export interface FiltrosDiagnosticosReporte {
  fechaInicio: string;
  fechaFin: string;
  especialidad?: string;
  especialistaId?: string;
  sistemaFiltro?: CodigoDiagnosticoReporte['sistema'];
  estado?: 'PRESUNTIVO' | 'DEFINITIVO';
  firma?: 'FIRMADA' | 'SIN_FIRMAR';
  sistema?: CodigoDiagnosticoReporte['sistema'];
  codigo?: string;
}

export interface OpcionesDiagnosticosReporte {
  especialidades: string[];
  especialistas: Array<{ especialidad: string; id: string; nombre: string }>;
  diagnosticos: CodigoDiagnosticoReporte[];
}

export interface PacientesPorDiagnosticoReporte extends ReportePaginado<PacienteReporte> {
  totalPeriodo: number;
  porcentaje: number;
}

export interface PacienteReporte {
  id: string;
  nombres: string;
  apellidos: string;
  numeroIdentificacion: string;
}

export interface EspecialistaReporte {
  id?: string;
  nombres: string;
  apellidos: string;
  especialidad: string;
}

export interface AsistenciaPacienteReporte {
  id: string;
  paciente: PacienteReporte;
  totalCitas: number;
  atendidas: number;
  noAsistieron: number;
  pendientes: number;
  canceladas: number;
  primeraCita: string;
  ultimaCita: string;
}

export interface RegistroHcReporte {
  id: string;
  paciente: PacienteReporte;
  totalHc: number;
  firmadas: number;
  pendientes: number;
  pdfDisponibles: number;
  primeraFecha: string;
  ultimaFecha: string;
}

export interface PacienteConHc extends PacienteReporte {
  totalHc: number;
  firmadas: number;
  pendientes: number;
}

export interface DiagnosticoPacienteReporte {
  id: string;
  fecha: string;
  codigo: string;
  sistema: string;
  descripcion: string;
  estado: string;
  tipo: string;
  firmada: boolean;
  especialidad: string;
  especialista: string;
}

export interface ResumenHcPaciente {
  paciente: PacienteReporte;
  totalHc: number;
  firmadas: number;
  pendientes: number;
  pdfNoDisponible: number;
  primeraFecha: string | null;
  ultimaFecha: string | null;
}

export interface ReporteNoAsistidos {
  paciente: PacienteReporte & { telefono?: string };
  especialidad: string;
  total: number;
  contador: number;
  ultimaInasistencia: string | null;
  citas: Array<{
    fecha: string;
    hora: string;
    especialista: string;
  }>;
}

export interface CitasPorEspecialistaReporte {
  especialistaId: string;
  especialista: string;
  especialidad: string;
  total: number;
  pendientes: number;
  confirmadas: number;
  atendidas: number;
  canceladas: number;
  noAsistieron: number;
}

export interface AsistenciasFiltros {
  pacienteId?: string;
  q?: string;
  estado?: string;
  fechaInicio?: string;
  fechaFin?: string;
  page?: number;
  limit?: number;
}

export interface RegistroHcFiltros {
  pacienteId?: string;
  q?: string;
  especialidad?: string;
  estadoFirma?: 'FIRMADA' | 'PENDIENTE';
  fechaInicio?: string;
  fechaFin?: string;
  page?: number;
  limit?: number;
}

export type TipoCsvReporte =
  | 'no-asistidos'
  | 'citas-por-especialista'
  | 'dashboard'
  | 'asistencias-por-paciente'
  | 'registro-hc';
