export const NIVELES_ACADEMICOS = ['Sin instrucción', 'Preescolar', 'Primaria', 'Secundaria', 'Técnico', 'Superior', 'Posgrado'];

const ETIQUETAS_HISTORICAS = new Map([
  ['Tecnico', 'Técnico'],
  ['Bano', 'Baño'],
  ['Alimentacion', 'Alimentación'],
  ['Telefono', 'Teléfono'],
]);

export function etiquetaOpcionFuncional(opcion: string): string {
  return ETIQUETAS_HISTORICAS.get(opcion) ?? opcion;
}
