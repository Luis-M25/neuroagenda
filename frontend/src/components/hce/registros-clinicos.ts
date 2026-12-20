/**
 * Qué se muestra de alergias, hábitos, indicaciones y consentimientos. Los valores que ponían solos
 * los antiguos desplegables (o la base) no se enseñan: no se sabe si alguien los eligió.
 */
type Texto = string | null | undefined;

export interface AlergiaRegistrada {
  id?: string;
  nombre?: Texto;
  descripcion?: Texto;
  tipo?: Texto;
  gravedad?: Texto;
  activa?: boolean;
}
export interface IndicacionRegistrada { id: string; nombre?: Texto; descripcion?: Texto; tipo?: Texto }
export interface HabitoRegistrado {
  id: string;
  tipo: string;
  afirmativo?: boolean;
  cantidad?: Texto;
  desde?: Texto;
  observacion?: Texto;
}

const POR_DEFECTO = {
  alergia: { tipo: ['', 'MEDICAMENTO'], gravedad: ['', 'LEVE', 'MODERADA'] },
  indicacion: { tipo: ['', 'RECOMENDACION'] },
  consentimiento: { tipo: ['', 'INFORMADO'], firmado: [false] },
} as const;

const ETIQUETAS: Record<string, string> = {
  MEDICAMENTO: 'Medicamento', ALIMENTO: 'Alimento', AMBIENTAL: 'Ambiental', OTRA: 'Otra', OTRO: 'Otro',
  LEVE: 'Leve', MODERADA: 'Moderada', GRAVE: 'Grave', SEVERA: 'Severa', REPOSO: 'Reposo', DIETA: 'Dieta',
  CONTROL: 'Control', RETORNO: 'Retorno', RECOMENDACION: 'Recomendación', FISIOTERAPIA: 'Fisioterapia',
  GENERAL: 'General', PROCEDIMIENTO: 'Procedimiento', DATOS: 'Tratamiento de datos', INFORMADO: 'Consentimiento informado',
  TABACO: 'Tabaco', ALCOHOL: 'Alcohol', DROGAS: 'Drogas', EJERCICIO: 'Ejercicio', SUENO: 'Sueño', ALIMENTACION: 'Alimentación',
};
export const etiquetaRegistro = (valor: Texto) => (valor ? ETIQUETAS[valor] ?? valor : '');
const unir = (...partes: Array<string | false | null | undefined>) => partes.filter(Boolean).join(' · ');

export function soloElegidos<T extends object>(modelo: keyof typeof POR_DEFECTO, registro: T): T {
  const porDefecto: Record<string, readonly unknown[]> = POR_DEFECTO[modelo];
  return Object.fromEntries(Object.entries(registro).filter(([campo, valor]) => !porDefecto[campo]?.includes(valor))) as T;
}

/** Los registros antiguos solo tienen descripción, que hace de nombre. */
export function nombreAlergia(alergia: AlergiaRegistrada) {
  return alergia.nombre?.trim() || alergia.descripcion?.trim() || '';
}

export function vistaAlergia(alergia: AlergiaRegistrada) {
  const { nombre, descripcion, tipo, gravedad } = soloElegidos('alergia', alergia);
  return {
    titulo: nombreAlergia(alergia),
    detalle: unir(nombre ? descripcion : '', etiquetaRegistro(gravedad), etiquetaRegistro(tipo)),
  };
}

export function vistaIndicacion(indicacion: IndicacionRegistrada) {
  const { nombre, descripcion, tipo } = soloElegidos('indicacion', indicacion);
  return {
    titulo: nombre?.trim() || indicacion.descripcion?.trim() || '',
    detalle: unir(nombre ? descripcion : '', etiquetaRegistro(tipo)),
  };
}

export function vistaHabito(habito: HabitoRegistrado) {
  return {
    titulo: etiquetaRegistro(habito.tipo),
    detalle: unir(habito.afirmativo === false && 'No', habito.cantidad, habito.desde && `Desde ${habito.desde}`, habito.observacion),
  };
}
