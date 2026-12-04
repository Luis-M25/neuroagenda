import { BadRequestException } from '@nestjs/common';

export type Agrupacion = 'dia' | 'semana' | 'mes' | 'anio';
const DIA = 86_400_000;
export const unidadSql = { dia: 'day', semana: 'week', mes: 'month', anio: 'year' } as const;
const fechaIso = (fecha: Date) => fecha.toISOString().slice(0, 10);

export function periodosDiagnosticos(desde: string, hasta: string, solicitada?: Agrupacion) {
  const inicial = new Date(`${desde}T00:00:00Z`);
  const limite = new Date(`${hasta}T00:00:00Z`);
  const dias = (limite.getTime() - inicial.getTime()) / DIA + 1;
  const agrupacion = solicitada ?? (dias <= 31 ? 'dia' : dias <= 120 ? 'semana' : dias <= 730 ? 'mes' : 'anio');
  const cursor = new Date(inicial);
  if (agrupacion === 'semana') cursor.setUTCDate(cursor.getUTCDate() - (cursor.getUTCDay() + 6) % 7);
  if (agrupacion === 'mes' || agrupacion === 'anio') cursor.setUTCDate(1);
  if (agrupacion === 'anio') cursor.setUTCMonth(0);
  const periodos: Array<{ clave: string; desde: string; hasta: string }> = [];
  while (cursor <= limite) {
    if (periodos.length === 2000) throw new BadRequestException('Para este rango, selecciona una agrupación temporal más amplia');
    const clave = fechaIso(cursor);
    if (agrupacion === 'anio') cursor.setUTCFullYear(cursor.getUTCFullYear() + 1);
    else if (agrupacion === 'mes') cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    else cursor.setUTCDate(cursor.getUTCDate() + (agrupacion === 'semana' ? 7 : 1));
    periodos.push({
      clave,
      desde: clave < desde ? desde : clave,
      hasta: fechaIso(new Date(Math.min(limite.getTime(), cursor.getTime() - DIA))),
    });
  }
  return { agrupacion, periodos };
}
