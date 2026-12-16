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

