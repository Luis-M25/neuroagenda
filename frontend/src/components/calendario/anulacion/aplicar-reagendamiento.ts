import { toast } from 'sonner';
import { citasApi } from '@/lib/api/citas.api';
import type { CitaConReagendamiento } from './ListaCitasReagendar';

export async function aplicarReagendamiento(citas: CitaConReagendamiento[], fecha: string) {
  const cambios = citas.filter((cita) => cita.estadoReagendamiento !== 'pendiente');
  const aplicadas = new Set<string>();
  if (!cambios.length) {
    toast.error('No hay cambios para aplicar');
    return { aplicadas, completo: false };
  }

  let reagendadas = 0;
  let canceladas = 0;
  const fallos: string[] = [];
  for (const { cita, estadoReagendamiento, nuevaFecha, nuevaHoraInicio, nuevaHoraFin } of cambios) {
    try {
      if (estadoReagendamiento === 'cancelada') {
        await citasApi.updateEstado(cita.id, {
          estado: 'CANCELADA', motivoCancelacion: 'Día no laborable', canceladaPor: 'ADMIN',
        });
        canceladas++;
      } else {
        if (!nuevaFecha || !nuevaHoraInicio || !nuevaHoraFin) throw new Error('Falta la nueva fecha o el nuevo horario');
        await citasApi.update(cita.id, {
          fecha: nuevaFecha, horaInicio: nuevaHoraInicio, horaFin: nuevaHoraFin,
          especialistaId: cita.especialistaId, especialidad: cita.especialidad, notasModificacion: `Reagendada desde ${fecha}`,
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
