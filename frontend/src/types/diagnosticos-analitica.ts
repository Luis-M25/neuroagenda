import type { CodigoDiagnosticoReporte, FiltrosDiagnosticosReporte } from './reportes';

export type AgrupacionDiagnostica = 'dia' | 'semana' | 'mes' | 'anio';
export type PestañaDiagnostica = 'resumen' | 'demografia' | 'registros';
export type DimensionDemografica = 'edad' | 'genero';
export type FiltrosAnalitica = FiltrosDiagnosticosReporte & {
  variante?: string;
  genero?: string;
  grupoEtario?: string;
  tipoDiagnostico?: 'PRINCIPAL' | 'SECUNDARIO';
  agrupacion?: AgrupacionDiagnostica;
  /** JSON [[sistema, código, variante], ...]; solo lo usa la demografía. */
  diagnosticos?: string;
};
export type DemografiaSeleccion = {
  pacientes: number;
  edadPromedio: number | null;
  porGenero: Array<{ nombre: string; pacientes: number }>;
  porEdad: Array<{ nombre: string; pacientes: number }>;
};
/** Alcance de la pestaña de demografía: sistema y diagnósticos elegidos (ids de FilaDiagnostico). */
export type AlcanceDemografia = { sistema?: 'CIE10' | 'DSM5'; seleccion: string[] };

export type OpcionDiagnostico = CodigoDiagnosticoReporte & { variante: string; nombre: string };
export type OpcionesAnalitica = {
  especialidades: string[];
  especialistas: Array<{ id: string; nombre: string; especialidad: string }>;
  generos: string[];
};
export type ConteosDiagnosticos = { pacientes: number; registros: number; confirmados: number; presuntivos: number };
export type FilaDiagnostico = ConteosDiagnosticos & OpcionDiagnostico & { id: string };
export type DistribucionDiagnostica = { id?: string; nombre: string; pacientes: number; registros: number };
export type IntervaloDiagnostico = { desde: string; hasta: string; cie10: number; dsm5: number };
export type CruceDemografico = { id: string; grupo: string; pacientes: number };

export interface AnaliticaDiagnosticos {
  generadoEn: string;
  basePacientes: number;
  total: ConteosDiagnosticos;
  diagnosticos: FilaDiagnostico[];
  sistemas: DistribucionDiagnostica[];
  estados: DistribucionDiagnostica[];
  especialidades: DistribucionDiagnostica[];
  especialistas: DistribucionDiagnostica[];
  firmas: DistribucionDiagnostica[];
  categorias: DistribucionDiagnostica[];
  agrupacion: AgrupacionDiagnostica;
  tendencia: IntervaloDiagnostico[];
  demografia: {
    porGenero: DistribucionDiagnostica[];
    porEdad: DistribucionDiagnostica[];
    edadPromedio: number | null;
    cruceEdad: CruceDemografico[];
    cruceGenero: CruceDemografico[];
  };
}

export type RegistroAnalitica = {
  id: string; fecha: string; paciente: string; identificacion: string;
  sistema: string; codigo: string; variante: string; descripcion: string;
  especialidad: string; especialista: string; estado: string; firmada: boolean;
};
