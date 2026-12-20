export interface Consulta {
  id: string;
  pacienteId: string;
  especialistaId: string;
  fecha: string;
  datos: Record<string, any>;
}

export interface FormConfig {
  id: string;
  especialidad: string;
  formName: string;
  campos: Record<string, any>;
}

interface ActividadFuncionalRegistro {
  id: string;
  pacienteId: string;
  actividadSignificativa: string | null;
  medidaIndependencia: number | null;
  cambiosDesempeno: string | null;
  actividadesVidaDiaria: string[];
  actividadesInstrumentales: string[];
  motricidadFina: string | null;
  activo: boolean;
  registradoPorId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ActividadFuncional = ActividadFuncionalRegistro;
export type ActividadFuncionalNino = ActividadFuncionalRegistro;

export interface ResponsableCuidadoNino {
  id: string;
  pacienteId: string;
  registroId: string | null;
  nombre: string;
  contacto: string | null;
  parentesco: string | null;
  activo: boolean;
  createdAt: string;
}

export interface OcupacionEscolaridadNino {
  id: string;
  pacienteId: string;
  ocupacionTexto: string | null;
  ocupacionEtiquetas: string[];
  nivelAcademico: string | null;
  escolaridadTexto: string | null;
  escolaridadEtiquetas: string[];
  activo: boolean;
  registradoPorId: string | null;
  responsables: ResponsableCuidadoNino[];
  createdAt: string;
  updatedAt: string;
}

export interface SaveActividadFuncionalData {
  actividadSignificativa?: string;
  medidaIndependencia?: number;
  cambiosDesempeno?: string;
  actividadesVidaDiaria?: string[];
  actividadesInstrumentales?: string[];
  motricidadFina?: string;
  motivo?: string;
}

export interface SaveOcupacionEscolaridadNinoData {
  ocupacionTexto?: string;
  ocupacionEtiquetas?: string[];
  nivelAcademico?: string;
  escolaridadTexto?: string;
  escolaridadEtiquetas?: string[];
  responsables?: Array<Pick<ResponsableCuidadoNino, 'nombre'> & Partial<Pick<ResponsableCuidadoNino, 'contacto' | 'parentesco'>>>;
  motivo?: string;
}

export interface AddAntecedenteData {
  ambito: 'PERSONAL' | 'FAMILIAR';
  categoria: string;
  descripcion: string;
  parentesco?: string;
  observacion?: string;
  fecha?: string;
}
