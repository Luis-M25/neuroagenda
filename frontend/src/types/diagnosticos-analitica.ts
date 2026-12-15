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
  /** JSON [[sistema, código, variante], ...] con los diagnósticos marcados en el panel lateral. */
  diagnosticos?: string;
};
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
  /** Diagnósticos disponibles con los filtros generales, sin aplicar la selección del panel. */
  opciones: FilaDiagnostico[];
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
