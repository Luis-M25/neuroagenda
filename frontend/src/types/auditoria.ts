export type DatosRegistro = Record<string, unknown>;

export interface EventoAuditoria {
  id: string;
  fecha: string;
  accion: string;
  entidad: string;
  entidadId: string | null;
  quien: { nombre: string | null; correo: string | null; rol: string | null } | null;
  sobre: Array<{ tipo: string; id: string; nombre: string }>;
  motivo: string | null;
  detalle: DatosRegistro | null;
  antes: DatosRegistro | null;
  despues: DatosRegistro | null;
  /** El lector no puede ver el contenido clínico de este registro. */
  restringido: boolean;
}

export interface PaginaAuditoria {
  total: number;
  pagina: number;
  limite: number;
  items: EventoAuditoria[];
}

export interface HistorialRegistro {
  datos: DatosRegistro | null;
  eventos: EventoAuditoria[];
}

export interface FiltrosAuditoria {
  personaId?: string;
  usuarioId?: string;
  afectado?: string;
  quien?: string;
  accion?: string;
  entidad?: string;
  desde?: string;
  hasta?: string;
  pagina?: number;
  limite?: number;
}
