import { hceApi } from '@/lib/api-client';

export const NIVELES_ACADEMICOS = ['Sin instrucción', 'Preescolar', 'Primaria', 'Secundaria', 'Técnico', 'Superior', 'Posgrado'];

export type EtiquetasModulos = {
  ocupacionEtiquetas: string[];
  escolaridadEtiquetas: string[];
  nivelAcademico: string[];
  actividadesVidaDiaria: string[];
  actividadesInstrumentales: string[];
};

export const ETIQUETAS_DEFAULT: EtiquetasModulos = {
  ocupacionEtiquetas: ['Ama de casa', 'Docente', 'Estudiante', 'Comerciante', 'Empleado', 'Independiente', 'Jubilado', 'Otro'],
  escolaridadEtiquetas: ['Alfabetizado', 'Primaria incompleta', 'Primaria completa', 'Secundaria incompleta', 'Secundaria completa', 'Técnico', 'Superior', 'Posgrado'],
  nivelAcademico: NIVELES_ACADEMICOS,
  actividadesVidaDiaria: ['Baño', 'Vestirse', 'Alimentación', 'Movilidad', 'Higiene personal', 'Continencia'],
  actividadesInstrumentales: ['Compras', 'Cocina', 'Manejo de dinero', 'Transporte', 'Medicamentos', 'Limpieza', 'Teléfono'],
};

export async function cargarEtiquetas(
  especialidad?: string,
  nino = false,
): Promise<EtiquetasModulos> {
  if (!especialidad) return ETIQUETAS_DEFAULT;
  try {
    const config: any = await hceApi.getFormsConfig(especialidad);
    const formOcupacion = nino ? 'ocupacion_escolaridad_nino' : 'ocupacion_escolaridad';
    const formActividad = nino ? 'actividad_funcional_nino' : 'actividad_funcional';
    const opciones = (form: string, field: string): string[] | null => {
      const item = config?.[form]?.fields?.find((fieldConfig: any) => fieldConfig.name === field);
      return Array.isArray(item?.options) && item.options.length ? item.options.map(String) : null;
    };
    return {
      ocupacionEtiquetas: opciones(formOcupacion, 'ocupacion_etiquetas') ?? ETIQUETAS_DEFAULT.ocupacionEtiquetas,
      escolaridadEtiquetas: opciones(formOcupacion, 'escolaridad_etiquetas') ?? ETIQUETAS_DEFAULT.escolaridadEtiquetas,
      nivelAcademico: opciones(formOcupacion, 'nivel_academico') ?? ETIQUETAS_DEFAULT.nivelAcademico,
      actividadesVidaDiaria: opciones(formActividad, 'actividades_vida_diaria') ?? ETIQUETAS_DEFAULT.actividadesVidaDiaria,
      actividadesInstrumentales: opciones(formActividad, 'actividades_instrumentales') ?? ETIQUETAS_DEFAULT.actividadesInstrumentales,
    };
  } catch {
    return ETIQUETAS_DEFAULT;
  }
}

export function cargarEtiquetasNino(especialidad?: string): Promise<EtiquetasModulos> {
  return cargarEtiquetas(especialidad, true);
}

const ETIQUETAS_HISTORICAS = new Map([
  ['Tecnico', 'Técnico'],
  ['Bano', 'Baño'],
  ['Alimentacion', 'Alimentación'],
  ['Telefono', 'Teléfono'],
]);

export function etiquetaOpcionFuncional(opcion: string): string {
  return ETIQUETAS_HISTORICAS.get(opcion) ?? opcion;
}
