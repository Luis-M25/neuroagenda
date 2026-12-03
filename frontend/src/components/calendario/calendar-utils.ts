import type { EstadoCita, Cita, CitaFallback, EditFormCita, UpdateCitaPayload } from '@/types/api';
import { horaFinCita } from '@/lib/duracion-cita';

export { hashColor } from '@/lib/hash-color';

export const HOURS = Array.from({ length: 11 }, (_, i) =>
  `${String(8 + i).padStart(2, '0')}:00`,
);

export const DAY_NAMES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];

export const STATUS_COLORS: Record<EstadoCita, string> = {
  PENDIENTE: '#F59E0B', CONFIRMADA: '#2563EB', EN_ESPERA: '#8B5CF6', EN_ATENCION: '#16A34A',
  ATENDIDA: '#4B5563', NO_ASISTIO: '#F97316', CANCELADA: '#DC2626', REAGENDADA: '#A855F7', RESERVADO: '#06B6D4',
};

export const BLOQUEADO_COLOR = '#6B21A8';
export const BLOQUEADO_BG = '#F3E8FF';
export const BLOQUEADO_BORDER = '#D8B4FE';

export const STATUS_LABELS: Record<EstadoCita, string> = {
  PENDIENTE: 'Pendiente', CONFIRMADA: 'Confirmada', EN_ESPERA: 'En espera', EN_ATENCION: 'En atención',
  ATENDIDA: 'Atendida', NO_ASISTIO: 'No asistió', CANCELADA: 'Cancelada', REAGENDADA: 'Reagendada', RESERVADO: 'Reservado',
};

export function initials(nombres: string, apellidos: string): string {
  return `${nombres.charAt(0)}${apellidos.charAt(0)}`.toUpperCase();
}

export function fmtDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function roundToSlot(h: number, m: number): string {
  if (h < 8) return '08:00';
  if (h >= 19) return '18:00';
  // Redondear a la hora entera mas cercana
  const hour = m >= 30 ? h + 1 : h;
  if (hour >= 19) return '18:00';
  return `${String(hour).padStart(2, '0')}:00`;
}

export function getClampInfo(isoStart: string): { slot: string; clamped: boolean; originalTime: string | null } {
  const date = new Date(isoStart);
  if (!isNaN(date.getTime())) {
    const h = date.getHours();
    const m = date.getMinutes();
    const clamped = h < 8 || h >= 19;
    return {
      slot: roundToSlot(h, m),
      clamped,
      originalTime: clamped ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` : null,
    };
  }
  const match = isoStart.match(/[T ](\d{1,2}):(\d{2})/);
  if (!match) return { slot: '08:00', clamped: true, originalTime: isoStart };
  const h = parseInt(match[1]);
  const m = parseInt(match[2]);
  const clamped = h < 8 || h >= 19;
  return {
    slot: roundToSlot(h, m),
    clamped,
    originalTime: clamped ? `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` : null,
  };
}

export function extractHour(isoStart: string): string {
  return getClampInfo(isoStart).slot;
}

export function formatDateEs(fecha: Date | string): string {
  const d = typeof fecha === 'string' ? new Date(fecha) : fecha;
  return d.toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function inputDateStr(fecha: Date | string): string {
  const d = typeof fecha === 'string' ? new Date(fecha) : fecha;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export type TabKey = 'estado' | 'cita' | 'paciente';

export function isCita(obj: Cita | CitaFallback | null): obj is Cita {
  return obj !== null && typeof (obj as any).paciente === 'object' && 'nombres' in (obj as any).paciente;
}

export function prepararCambiosCita(
  cita: Pick<Cita, 'fecha' | 'especialistaId' | 'especialidad' | 'horaInicio' | 'horaFin' | 'lugar' | 'motivo'>,
  form: EditFormCita,
): UpdateCitaPayload {
  const payload: UpdateCitaPayload = {};
  if (form.especialistaId && form.especialistaId !== cita.especialistaId) payload.especialistaId = form.especialistaId;
  if (form.especialidad !== cita.especialidad) payload.especialidad = form.especialidad;
  if (form.fecha !== inputDateStr(cita.fecha)) payload.fecha = form.fecha;
  if (form.horaInicio !== cita.horaInicio) payload.horaInicio = form.horaInicio;
  if (payload.fecha !== undefined || payload.especialistaId || payload.horaInicio !== undefined || form.horaFin !== cita.horaFin) {
    const fin = horaFinCita(form.horaInicio);
    if (!fin) throw new Error('Selecciona una hora que permita completar la cita el mismo día');
    payload.horaFin = fin;
  }
  if (form.lugar !== cita.lugar) payload.lugar = form.lugar;
  if (form.motivo !== cita.motivo) payload.motivo = form.motivo;
  if (form.notasModificacion.trim()) payload.notasModificacion = form.notasModificacion.trim();
  return payload;
}
