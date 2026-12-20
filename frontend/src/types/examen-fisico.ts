/** Regiones que se pueden elegir en el examen físico (el backend valida la misma lista). */
export const REGIONES_EXAMEN = [
  'Abdomen', 'Axilas/Mamas', 'Boca', 'Cabeza', 'Columna', 'Cuello', 'Cardiovascular', 'Digestivo',
  'Endocrino', 'Genital', 'Hemolinfático', 'Ingle/Periné', 'Miembros inferiores', 'Miembros superiores',
  'Músculo esquelético', 'Nervioso', 'Oídos', 'Ojos', 'Orofaringe', 'Órganos', 'Piel y anexos',
];

/** `conPatologia: null` solo aparece en registros trasladados que nunca se calificaron. */
export type RegionExamen = { region: string; conPatologia: boolean | null; descripcion: string };
