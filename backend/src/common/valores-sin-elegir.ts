/**
 * Valores que la base o los antiguos desplegables ponían solos: no se sabe si alguien los eligió,
 * así que no se muestran. Los demás (p. ej. una alergia «GRAVE») sí se conservan a la vista.
 */
const POR_DEFECTO: Record<string, unknown[]> = {
  'alergia.tipo': ['', 'MEDICAMENTO'],
  'alergia.gravedad': ['', 'LEVE', 'MODERADA'],
  'indicacion.tipo': ['', 'RECOMENDACION'],
  'consentimiento.tipo': ['', 'INFORMADO'],
  'consentimiento.firmado': [false],
};

export function sinElegir(modelo: string, campo: string, valor: unknown): boolean {
  return POR_DEFECTO[`${modelo}.${campo}`]?.includes(valor) ?? false;
}

export function soloElegidos<T extends object>(modelo: string, registro: T): T {
  return Object.fromEntries(Object.entries(registro).filter(([campo, valor]) => !sinElegir(modelo, campo, valor))) as T;
}
