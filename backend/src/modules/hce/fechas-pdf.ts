/** Las columnas de solo fecha llegan a medianoche UTC; en hora de Ecuador retrocederían un día. */
const esFechaSinHora = (date: Date) => date.getTime() % 86_400_000 === 0;
const comoDiaLocal = (date: Date) =>
  esFechaSinHora(date) ? new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) : date;

export function formatDate(value?: Date | string | null): string {
  if (!value) return '—';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('es-EC', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    ...(esFechaSinHora(date) && { timeZone: 'UTC' }),
  });
}

export function calcularEdad(
  fechaNacimiento?: Date | string | null,
  referencia?: Date | string | null,
): string {
  if (!fechaNacimiento) return '—';
  const nac = comoDiaLocal(new Date(fechaNacimiento));
  const ref = referencia ? (referencia instanceof Date ? referencia : new Date(referencia)) : new Date();
  if (Number.isNaN(nac.getTime()) || Number.isNaN(ref.getTime())) return '—';

  let edad = ref.getFullYear() - nac.getFullYear();
  const mes = ref.getMonth() - nac.getMonth();
  if (mes < 0 || (mes === 0 && ref.getDate() < nac.getDate())) edad -= 1;
  return edad >= 0 ? `${edad} años` : '—';
}
