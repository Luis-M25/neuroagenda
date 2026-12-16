import { ETIQUETAS_ESTADO_CITA } from '@/lib/utils';

export const fieldClass =
  'h-10 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm outline-hidden focus:border-primary-400 focus:ring-2 focus:ring-primary-100';

export function formatFechaEc(value?: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('es-EC', {
    timeZone: 'America/Guayaquil',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

export function estadoLabel(value: string): string {
  if (value in ETIQUETAS_ESTADO_CITA) return ETIQUETAS_ESTADO_CITA[value as keyof typeof ETIQUETAS_ESTADO_CITA];
  const texto = value.replace(/_/g, ' ').toLocaleLowerCase('es-EC');
  return texto.charAt(0).toLocaleUpperCase('es-EC') + texto.slice(1);
}

export function estadoVariant(
  estado: string,
): 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'purple' | 'orange' {
  if (estado === 'ATENDIDA' || estado === 'FIRMADA') return 'success';
  if (estado === 'NO_ASISTIO' || estado === 'CANCELADA') return 'danger';
  if (estado === 'EN_ATENCION') return 'purple';
  if (estado === 'CONFIRMADA' || estado === 'EN_ESPERA') return 'info';
  if (estado === 'PENDIENTE') return 'warning';
  return 'neutral';
}
