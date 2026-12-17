import { BadRequestException } from '@nestjs/common';

export const REGIONES_EXAMEN = [
  'Abdomen', 'Axilas/Mamas', 'Boca', 'Cabeza', 'Columna', 'Cuello', 'Cardiovascular', 'Digestivo',
  'Endocrino', 'Genital', 'Hemolinfático', 'Ingle/Periné', 'Miembros inferiores', 'Miembros superiores',
  'Músculo esquelético', 'Nervioso', 'Oídos', 'Ojos', 'Orofaringe', 'Órganos', 'Piel y anexos',
];

/** Áreas del formato anterior sin una región equivalente: se conservan con su nombre, no se agregan nuevas. */
export const REGIONES_ANTERIORES = ['General', 'Respiratorio', 'Extremidades', 'Cabeza/Cuello'];

/** `conPatologia: null` solo existe en lo trasladado: tenía observación pero nunca se calificó. */
export type RegionExamen = { region: string; conPatologia: boolean | null; descripcion: string };

/** Comprueba la lista que reemplaza a la guardada y la devuelve como objetos planos. */
export function validarRegionesExamen(nuevas: RegionExamen[], guardadas: unknown): RegionExamen[] {
  const previas = (Array.isArray(guardadas) ? guardadas : []) as RegionExamen[];
  if (previas.some((previa) => !nuevas.some((fila) => fila.region === previa.region))) {
    throw new BadRequestException('Las regiones registradas no se pueden eliminar; puede corregirlas');
  }
  return nuevas.map(({ region, conPatologia, descripcion }) => {
    const previa = previas.find((fila) => fila.region === region);
    if (!previa && !REGIONES_EXAMEN.includes(region)) {
      throw new BadRequestException(`La región «${region}» ya no se puede agregar`);
    }
    if (conPatologia === null && previa?.conPatologia !== null) {
      throw new BadRequestException(`Indique si «${region}» es con patología o sin patología`);
    }
    return { region, conPatologia, descripcion: descripcion.trim() };
  });
}
