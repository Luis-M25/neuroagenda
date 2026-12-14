import { hceApi } from '@/lib/api-client';

export type EtiquetasModulos = {
  ocupacionEtiquetas: string[];
  escolaridadEtiquetas: string[];
  nivelAcademico: string[];
};

export const ETIQUETAS_DEFAULT: EtiquetasModulos = {
  ocupacionEtiquetas: ['Ama de casa', 'Docente', 'Estudiante', 'Comerciante', 'Empleado', 'Independiente', 'Jubilado', 'Otro'],
  escolaridadEtiquetas: ['Alfabetizado', 'Primaria incompleta', 'Primaria completa', 'Secundaria incompleta', 'Secundaria completa', 'Técnico', 'Superior', 'Posgrado'],
  nivelAcademico: ['Sin instrucción', 'Preescolar', 'Primaria', 'Secundaria', 'Técnico', 'Superior', 'Posgrado'],
};

const ETIQUETAS_HISTORICAS = new Map([
  ['Tecnico', 'Técnico'],
  ['Bano', 'Baño'],
  ['Alimentacion', 'Alimentación'],
  ['Telefono', 'Teléfono'],
]);

export function etiquetaOpcionFuncional(opcion: string): string {
  return ETIQUETAS_HISTORICAS.get(opcion) ?? opcion;
}

export async function cargarEtiquetas(
  especialidad: string | undefined,
  nino: boolean,
): Promise<EtiquetasModulos> {
  if (!especialidad) return ETIQUETAS_DEFAULT;
  try {
    const cfg: any = await hceApi.getFormsConfig(especialidad);
    const form = nino ? 'ocupacion_escolaridad_nino' : 'ocupacion_escolaridad';
    const opciones = (field: string): string[] | null => {
      const f = cfg?.[form]?.fields?.find((x: any) => x.name === field);
      return Array.isArray(f?.options) && f.options.length ? f.options.map(String) : null;
    };
    return {
      ocupacionEtiquetas: opciones('ocupacion_etiquetas') ?? ETIQUETAS_DEFAULT.ocupacionEtiquetas,
      escolaridadEtiquetas: opciones('escolaridad_etiquetas') ?? ETIQUETAS_DEFAULT.escolaridadEtiquetas,
      nivelAcademico: opciones('nivel_academico') ?? ETIQUETAS_DEFAULT.nivelAcademico,
    };
  } catch {
    return ETIQUETAS_DEFAULT;
  }
}
