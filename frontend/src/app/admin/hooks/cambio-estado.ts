import { format } from 'date-fns';
import { toast } from 'sonner';
import { especialistasApi } from '@/lib/api/especialistas.api';
import { afectacion, type SolicitudBloqueo } from '@/components/calendario/bloqueo/citas-pendientes';
import type { Especialista } from '@/types/api';

interface CambioEstado {
  /** Registros de usuario con su especialista, como los devuelve `GET /especialistas`. */
  especialistas: any[];
  estado: NonNullable<Especialista['estado']>;
  desde?: string;
  hasta?: string;
  motivo?: string;
  mensaje: string;
  onExito: () => void;
}

export const hoy = () => format(new Date(), 'yyyy-MM-dd');

/** Cambio de estado de uno o varios especialistas, listo para resolver las citas que lo impidan. */
export function solicitudCambioEstado(cambio: CambioEstado): SolicitudBloqueo {
  const { especialistas, estado, desde, hasta, motivo = '', mensaje, onExito } = cambio;
  const suspendido = estado === 'SUSPENDIDO_TEMPORAL';
  const ids: string[] = especialistas.map((e) => e.id);

  return {
    accion: estado === 'DESHABILITADO' ? 'deshabilitar' : 'suspender',
    motivo: motivo.trim(),
    afecta: afectacion(
      especialistas.map((e) => e.especialista?.id ?? e.id),
      suspendido && desde ? desde : hoy(),
      suspendido ? hasta || undefined : undefined,
    ),
    enviar: async (resolucion) => {
      const datos = {
        estado,
        fechaInicioSuspension: suspendido ? desde : undefined,
        fechaFinSuspension: suspendido ? hasta || undefined : undefined,
        motivo: (resolucion.motivo ?? motivo).trim() || undefined,
        cancelarCitas: resolucion.cancelarCitas,
      };
      if (ids.length === 1) await especialistasApi.updateEstado(ids[0], datos);
      else await especialistasApi.cambiarEstadoGrupal(ids, datos);
      toast.success(mensaje);
      onExito();
    },
  };
}
