import type { SelectedSlot } from '@/components/calendario/WeeklySlotPicker';
import type { CitaConReagendamiento } from './ListaCitasReagendar';

type Asignaciones = Record<string, SelectedSlot>;

const especialistaDe = (citas: CitaConReagendamiento[], citaId: string) =>
  citas.find(({ cita }) => cita.id === citaId)?.cita.especialistaId;

/**
 * Horarios ya asignados a las citas de un especialista. Un horario es de quien lo atiende: lo que se
 * asignó al especialista 1 a las 10:00 no ocupa las 10:00 del especialista 2.
 */
export function horariosDelEspecialista(asignaciones: Asignaciones, citas: CitaConReagendamiento[], especialistaId?: string) {
  return Object.entries(asignaciones)
    .filter(([citaId]) => especialistaDe(citas, citaId) === especialistaId)
    .map(([, horario]) => horario);
}

/** Cita del mismo especialista que ya tiene ese horario, si la hay. */
export function citaAsignadaEn(asignaciones: Asignaciones, citas: CitaConReagendamiento[], especialistaId: string | undefined, horario: SelectedSlot) {
  return Object.keys(asignaciones).find((citaId) => especialistaDe(citas, citaId) === especialistaId
    && asignaciones[citaId].fecha === horario.fecha && asignaciones[citaId].horaInicio === horario.horaInicio);
}
