import { addDaysStr, isValidDate } from '@/lib/utils';

export type UnidadDashboard = 'dia' | 'semana' | 'mes';
export type RangoDashboard = { fechaInicio: string; fechaFin: string };

const DIA_MS = 86_400_000;

function fechaIso(fecha: Date) {
  return fecha.toISOString().split('T')[0];
}

function lunesDePrimeraSemana(anio: number) {
  const cuatroDeEnero = Date.UTC(anio, 0, 4);
  return cuatroDeEnero - ((new Date(cuatroDeEnero).getUTCDay() + 6) % 7) * DIA_MS;
}

export function valorPeriodo(fecha: string, unidad: UnidadDashboard): string {
  if (unidad === 'dia') return fecha;
  if (unidad === 'mes') return fecha.replace(/-\d{2}$/, '');

  const instante = Date.parse(`${fecha}T00:00:00Z`);
  const jueves = new Date(instante + (3 - (new Date(instante).getUTCDay() + 6) % 7) * DIA_MS);
  const anio = jueves.getUTCFullYear();
  const semana = Math.floor((jueves.getTime() - lunesDePrimeraSemana(anio)) / (7 * DIA_MS)) + 1;
  return `${String(anio).padStart(4, '0')}-W${String(semana).padStart(2, '0')}`;
}

function limitesPeriodo(valor: string, unidad: UnidadDashboard): RangoDashboard | null {
  if (unidad === 'dia') {
    return isValidDate(valor) ? { fechaInicio: valor, fechaFin: valor } : null;
  }
  if (unidad === 'mes') {
    const inicio = `${valor}-01`;
    if (!isValidDate(inicio)) return null;
    const [anio, mes] = valor.split('-').map(Number);
    return { fechaInicio: inicio, fechaFin: fechaIso(new Date(Date.UTC(anio, mes, 0))) };
  }

  const partes = /^(\d{4})-W(\d{2})$/.exec(valor);
  if (!partes) return null;
  const anio = Number(partes[1]);
  const semana = Number(partes[2]);
  const lunes = lunesDePrimeraSemana(anio) + (semana - 1) * 7 * DIA_MS;
  if (anio < 1000 || semana < 1 || semana > 53 || lunes >= lunesDePrimeraSemana(anio + 1)) return null;
  const fechaInicio = fechaIso(new Date(lunes));
  const fechaFin = fechaIso(new Date(lunes + 6 * DIA_MS));
  return isValidDate(fechaInicio) && isValidDate(fechaFin) ? { fechaInicio, fechaFin } : null;
}

export function resolverRangoDashboard(borrador: RangoDashboard, unidad: UnidadDashboard): RangoDashboard | null {
  const desde = limitesPeriodo(borrador.fechaInicio, unidad);
  const hasta = limitesPeriodo(borrador.fechaFin, unidad);
  return desde && hasta ? { fechaInicio: desde.fechaInicio, fechaFin: hasta.fechaFin } : null;
}

export function desplazarPeriodo(fecha: string, unidad: UnidadDashboard, paso: number): string {
  if (unidad === 'mes') {
    const [anio, mes] = fecha.split('-').map(Number);
    return valorPeriodo(fechaIso(new Date(Date.UTC(anio, mes - 1 + paso, 1))), unidad);
  }
  return valorPeriodo(addDaysStr(fecha, paso * (unidad === 'semana' ? 7 : 1)), unidad);
}
