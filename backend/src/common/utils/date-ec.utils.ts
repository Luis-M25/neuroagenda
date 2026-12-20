const EC_TZ_OFFSET_MINUTES = -5 * 60;

export function fechaHoyEc(ahora = new Date()): string {
  return new Date(ahora.getTime() + EC_TZ_OFFSET_MINUTES * 60_000).toISOString().slice(0, 10);
}

/** Hora de Ecuador (HH:mm) de un instante, sin depender de la zona horaria del servidor. */
export function horaEc(instante = new Date()): string {
  return new Date(instante.getTime() + EC_TZ_OFFSET_MINUTES * 60_000).toISOString().slice(11, 16);
}

export function ecStartOfDay(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day) - EC_TZ_OFFSET_MINUTES * 60_000);
}

export function ecEndOfDay(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day + 1) - EC_TZ_OFFSET_MINUTES * 60_000 - 1);
}

export function parseEcDate(fecha: string): Date {
  const [y, m, d] = fecha.split('-').map(Number);
  return ecStartOfDay(y, m, d);
}

export function ecDateRange(fecha: string): { gte: Date; lt: Date } {
  const [y, m, d] = fecha.split('-').map(Number);
  return {
    gte: ecStartOfDay(y, m, d),
    lt: ecStartOfDay(y, m, d + 1),
  };
}

export function fechaIsoValida(fecha: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return false;
  const valor = new Date(`${fecha}T00:00:00Z`);
  return !Number.isNaN(valor.getTime()) && valor.toISOString().slice(0, 10) === fecha;
}

// Citas y bloqueos guardan una fecha civil con la hora en otro campo.
// El rango incluye tanto las filas antiguas de las 00:00Z como las nuevas de las 05:00Z.
export function rangoDiasAgenda(inicio: string, fin = inicio): { gte: Date; lt: Date } {
  const gte = new Date(`${inicio}T00:00:00Z`);
  const lt = new Date(`${fin}T00:00:00Z`);
  lt.setUTCDate(lt.getUTCDate() + 1);
  return { gte, lt };
}
