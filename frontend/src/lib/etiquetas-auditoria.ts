/** Textos legibles para los códigos internos que muestra el registro de auditoría. */

const ROLES: Record<string, string> = {
  ADMIN: 'Administrador',
  ADMISION: 'Admisión',
  ADMISION_PRINCIPAL: 'Admisión principal',
  ESPECIALISTA: 'Especialista',
  ENFERMERO: 'Enfermería',
  AUDITOR: 'Auditoría',
  PORTERO: 'Portería',
};

// Palabras que el código guarda sin tilde.
const TILDES: Record<string, string> = {
  sesion: 'sesión', admision: 'admisión', atencion: 'atención', revision: 'revisión', derivacion: 'derivación',
  contrasena: 'contraseña', configuracion: 'configuración', identificacion: 'identificación', informacion: 'información',
  prescripcion: 'prescripción', anulacion: 'anulación', suspension: 'suspensión', reactivacion: 'reactivación',
  notificacion: 'notificación', diagnostico: 'diagnóstico', clinica: 'clínica',
  medico: 'médico', categoria: 'categoría', auditoria: 'auditoría', administracion: 'administración',
  password: 'contraseña', codigo: 'código', dia: 'día', modulo: 'módulo', modulos: 'módulos', catalogo: 'catálogo',
  examenes: 'exámenes', optometria: 'optometría', evaluacion: 'evaluación', discusion: 'discusión', habito: 'hábito',
  indicacion: 'indicación', neuropsicometrica: 'neuropsicométrica', diagnosticos: 'diagnósticos', odontologia: 'odontología',
};

/** "INICIO_SESION" → "Inicio sesión"; "HorarioEspecialista" → "Horario especialista". */
export function etiquetaCodigo(codigo?: string | null): string {
  if (!codigo) return '-';
  const texto = codigo
    .replace(/([a-z])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((palabra) => TILDES[palabra] ?? palabra)
    .join(' ');
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function etiquetaRol(rol?: string | null): string {
  if (!rol) return '-';
  return ROLES[rol] ?? etiquetaCodigo(rol);
}

/** Muestra el detalle como "clave: valor · clave: valor" en lugar del JSON en bruto. */
export function resumenDetalle(detalle: unknown): string {
  if (detalle == null || detalle === '') return '-';
  let valor = detalle;
  if (typeof valor === 'string') {
    try { valor = JSON.parse(valor); } catch { return valor as string; }
  }
  if (typeof valor !== 'object' || valor === null) return String(valor);
  return Object.entries(valor as Record<string, unknown>)
    .filter(([, v]) => v != null && v !== '')
    .map(([clave, v]) => {
      const texto = typeof v === 'object' ? JSON.stringify(v) : String(v);
      return `${clave}: ${clave === 'rol' ? etiquetaRol(texto) : texto}`;
    })
    .join(' · ') || '-';
}
