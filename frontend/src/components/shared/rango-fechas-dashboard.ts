import { addDaysStr, isValidDate } from '@/lib/utils';

export type RangoDashboard = { fechaInicio: string; fechaFin: string };

export function rangoDelDia(fecha: string): RangoDashboard {
  return { fechaInicio: fecha, fechaFin: fecha };
}

export function rangoDeLaSemana(fecha: string): RangoDashboard {
  return { fechaInicio: addDaysStr(fecha, -6), fechaFin: fecha };
}

export function rangoDelMes(fecha: string): RangoDashboard {
  return { fechaInicio: addDaysStr(fecha, -29), fechaFin: fecha };
}

export function esRangoValido(rango: RangoDashboard): boolean {
  return isValidDate(rango.fechaInicio) && isValidDate(rango.fechaFin) && rango.fechaInicio <= rango.fechaFin;
}
