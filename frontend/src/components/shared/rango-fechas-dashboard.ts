import { addDaysStr, isValidDate } from '@/lib/utils';

export type RangoDashboard = { fechaInicio: string; fechaFin: string };

export function rangoDelDia(fecha: string): RangoDashboard {
  return { fechaInicio: fecha, fechaFin: fecha };
}

export function rangoDeLaSemana(fecha: string): RangoDashboard {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const diaSemana = new Date(Date.UTC(anio, mes - 1, dia)).getUTCDay();
  const lunes = addDaysStr(fecha, -((diaSemana + 6) % 7));
  return { fechaInicio: lunes, fechaFin: addDaysStr(lunes, 6) };
}

export function rangoDelMes(fecha: string): RangoDashboard {
  const [anio, mes] = fecha.split('-').map(Number);
  const prefijo = fecha.slice(0, 7);
  const ultimoDia = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return { fechaInicio: `${prefijo}-01`, fechaFin: `${prefijo}-${String(ultimoDia).padStart(2, '0')}` };
}

export function esRangoValido(rango: RangoDashboard): boolean {
  return isValidDate(rango.fechaInicio) && isValidDate(rango.fechaFin) && rango.fechaInicio <= rango.fechaFin;
}
