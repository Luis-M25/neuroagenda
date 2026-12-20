/** Alergias, hábitos, indicaciones, vacunas y consentimientos: qué se guarda y qué se muestra. */
import { BadRequestException } from '@nestjs/common';
import { soloElegidos } from '../../common/valores-sin-elegir';

type Texto = string | null | undefined;
const limpio = (valor: Texto) => valor?.trim() ?? '';
const unir = (...partes: Array<string | false | null | undefined>) => partes.filter(Boolean).join(' · ');

const ETIQUETAS: Record<string, string> = {
  MEDICAMENTO: 'Medicamento', ALIMENTO: 'Alimento', AMBIENTAL: 'Ambiental', OTRA: 'Otra', OTRO: 'Otro',
  LEVE: 'Leve', MODERADA: 'Moderada', GRAVE: 'Grave', SEVERA: 'Severa', REPOSO: 'Reposo', DIETA: 'Dieta',
  CONTROL: 'Control', RETORNO: 'Retorno', RECOMENDACION: 'Recomendación', FISIOTERAPIA: 'Fisioterapia',
  GENERAL: 'General', PROCEDIMIENTO: 'Procedimiento', DATOS: 'Tratamiento de datos', INFORMADO: 'Consentimiento informado',
  TABACO: 'Tabaco', ALCOHOL: 'Alcohol', DROGAS: 'Drogas', EJERCICIO: 'Ejercicio', SUENO: 'Sueño', ALIMENTACION: 'Alimentación',
};
const etiqueta = (valor: Texto) => (valor ? ETIQUETAS[valor] ?? valor : '');

function exigirTexto(nombre: string, descripcion: string) {
  if (!nombre && !descripcion) throw new BadRequestException('Escriba el nombre o la descripción.');
}

export function datosAlergia(dto: { nombre?: string; descripcion?: string; tipo?: string; gravedad?: string }) {
  const nombre = limpio(dto.nombre);
  const descripcion = limpio(dto.descripcion);
  exigirTexto(nombre, descripcion);
  return { nombre: nombre || null, descripcion, tipo: dto.tipo ?? '', gravedad: dto.gravedad ?? '' };
}

export function datosIndicacion(dto: { nombre?: string; descripcion?: string; tipo?: string }) {
  const nombre = limpio(dto.nombre);
  const descripcion = limpio(dto.descripcion);
  exigirTexto(nombre, descripcion);
  return { nombre: nombre || null, descripcion, tipo: dto.tipo ?? '' };
}

/** Las vacunas son historial: admiten fechas pasadas, nunca futuras (día de Ecuador). */
export function fechaVacuna(texto: string): Date {
  const hoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guayaquil' }).format(new Date());
  const fecha = new Date(`${texto}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto) || Number.isNaN(fecha.getTime()) || fecha.toISOString().slice(0, 10) !== texto || texto > hoy) {
    throw new BadRequestException('Seleccione la fecha en que se aplicó la vacuna; no puede ser futura.');
  }
  return fecha;
}

/** `[nombre, descripción]`. Los registros antiguos solo tienen descripción, que hace de nombre. */
export function filaAlergia(registro: { nombre?: Texto; descripcion?: Texto; tipo?: Texto; gravedad?: Texto }): [string, string] {
  const { nombre, descripcion, tipo, gravedad } = soloElegidos('alergia', registro);
  return [limpio(nombre) || limpio(descripcion), unir(nombre ? limpio(descripcion) : '', etiqueta(gravedad), etiqueta(tipo))];
}

export function filaIndicacion(registro: { nombre?: Texto; descripcion?: Texto; tipo?: Texto }): [string, string] {
  const { nombre, descripcion, tipo } = soloElegidos('indicacion', registro);
  return [limpio(nombre) || limpio(descripcion), unir(nombre ? limpio(descripcion) : '', etiqueta(tipo))];
}

export function filaHabito(habito: { tipo?: Texto; afirmativo?: boolean | null; cantidad?: Texto; desde?: Texto; observacion?: Texto }): [string, string] {
  return [etiqueta(habito.tipo), unir(
    habito.afirmativo === false && 'No', habito.cantidad, habito.desde && `Desde ${habito.desde}`, habito.observacion,
  )];
}

export function textoConsentimiento(registro: { titulo: string; tipo?: Texto; firmado?: boolean }): string {
  const { titulo, tipo, firmado } = soloElegidos('consentimiento', registro);
  return unir(titulo, etiqueta(tipo), firmado && 'Firmado');
}
