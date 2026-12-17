import { toast } from 'sonner';
import { citasApi } from '@/lib/api/citas.api';
import type { CitaConReagendamiento } from './ListaCitasReagendar';

export async function aplicarReagendamiento(citas: CitaConReagendamiento[], motivo?: string) {
  const motivoCancelacion = motivo?.trim() || 'Día no laborable';
  const cambios = citas.filter((cita) => cita.estadoReagendamiento !== 'pendiente');
  const aplicadas = new Set<string>();
  if (!cambios.length) {
    toast.error('No hay cambios para aplicar');
    return { aplicadas, completo: false };
  }

  // `motivo` solo llega al suspender o bloquear; ahí no se cancela nada sin escribirlo.
  if (motivo !== undefined && !motivo.trim() && cambios.some((c) => c.estadoReagendamiento === 'cancelada')) {
    toast.error('Indique el motivo para cancelar citas');
    return { aplicadas, completo: false };
  }

  const porBloqueo = motivo !== undefined;
  let reagendadas = 0;
  let canceladas = 0;
  const fallos: string[] = [];
  for (const { cita, estadoReagendamiento, nuevaFecha, nuevaHoraInicio, nuevaHoraFin } of cambios) {
    try {
      if (estadoReagendamiento === 'cancelada') {
        if (porBloqueo && cita.consultaEnBorrador) throw new Error('Una cita con consulta en borrador no se puede cancelar');
        await citasApi.updateEstado(cita.id, {
          estado: 'CANCELADA', motivoCancelacion, canceladaPor: 'ADMIN',
        });
        canceladas++;
      } else {
        if (!nuevaFecha || !nuevaHoraInicio || !nuevaHoraFin) throw new Error('Falta la nueva fecha o el nuevo horario');
        // Al suspender o bloquear se crea una cita nueva: admite las que están en espera o en atención
        // y conserva la consulta en borrador.
        if (porBloqueo) await citasApi.reagendar(cita.id, {
          fecha: nuevaFecha, horaInicio: nuevaHoraInicio, horaFin: nuevaHoraFin,
          especialistaId: cita.especialistaId, porBloqueo, notasModificacion: `Reagendada desde ${cita.fecha}`,
        });
        else await citasApi.update(cita.id, {
          fecha: nuevaFecha, horaInicio: nuevaHoraInicio, horaFin: nuevaHoraFin,
          especialistaId: cita.especialistaId, especialidad: cita.especialidad, notasModificacion: `Reagendada desde ${cita.fecha}`,
        });
        reagendadas++;
      }
      aplicadas.add(cita.id);
    } catch (error) {
      fallos.push(error instanceof Error ? error.message : 'No se pudo modificar la cita');
    }
  }

  const resumen = `${reagendadas} reagendadas, ${canceladas} canceladas`;
  if (fallos.length) toast.warning(`${resumen}. ${fallos.length} sin aplicar. ${fallos[0]}`);
  else toast.success(resumen);
  return { aplicadas, completo: fallos.length === 0 };
}
