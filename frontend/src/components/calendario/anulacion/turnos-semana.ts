import { minutosEntreHoras } from '@/lib/duracion-cita';
import { horariosApi } from '@/lib/api-client';
import type { SlotCell } from '@/components/calendario/WeeklySlotPicker';
import type { CitaConReagendamiento } from './ListaCitasReagendar';

/** Días en que un especialista quedará suspendido o bloqueado. */
export type Afecta = (especialistaId: string, fecha: string) => boolean;

export function fmtDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Turnos de un especialista en los días dados; los que se van a bloquear salen sin horario. */
export async function cargarSemana(espId: string, dias: Date[], nombreEsp: string, afecta?: Afecta): Promise<Record<string, SlotCell[]>> {
  const porFecha: Record<string, SlotCell[]> = {};
  for (const d of dias) {
    const dk = fmtDate(d);
    if (afecta?.(espId, dk)) {
      porFecha[dk] = [];
      continue;
    }
    try {
      const slots = await horariosApi.getDisponibles(espId, dk);
      porFecha[dk] = slots.map((s) => ({
        fecha: dk,
        horaInicio: s.horaInicio,
        horaFin: s.horaFin,
        duracionMinutos: s.duracionMinutos,
        estado: s.estado === 'DISPONIBLE' ? 'disponible' as const : 'ocupado' as const,
        ocupadoPor: s.estado !== 'DISPONIBLE' ? nombreEsp : undefined,
      })).sort((a: SlotCell, b: SlotCell) => a.horaInicio.localeCompare(b.horaInicio));
    } catch {
      porFecha[dk] = [];
    }
  }
  return porFecha;
}

/** La cita elegida que sigue pendiente se muestra en su horario original como referencia. */
export function conCitaSeleccionada(slots: Record<string, SlotCell[]>, elegida: CitaConReagendamiento | undefined) {
  if (elegida?.estadoReagendamiento !== 'pendiente') return slots;
  const { cita } = elegida;
  const delDia = (slots[cita.fecha] ?? []).filter((s) => s.horaInicio !== cita.horaInicio);
  delDia.push({
    fecha: cita.fecha,
    horaInicio: cita.horaInicio,
    horaFin: cita.horaFin,
    duracionMinutos: minutosEntreHoras(cita.horaInicio, cita.horaFin),
    estado: 'seleccionado',
    ocupadoPor: `${cita.paciente} · ${cita.especialista}`,
  });
  return { ...slots, [cita.fecha]: delDia.sort((a, b) => a.horaInicio.localeCompare(b.horaInicio)) };
}
