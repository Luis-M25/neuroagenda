'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { ApiError } from '@/lib/api/client';

export interface CitaPendiente {
  id: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  duracionMinutos: number;
  estado: string;
  especialidad: string;
  especialistaId: string;
  paciente: { nombres: string; apellidos: string; numeroIdentificacion?: string };
  especialista: { nombres: string; apellidos: string };
  /** El especialista ya escribió en la consulta: no se puede cancelar ni pasar a otra persona. */
  consultaEnBorrador?: boolean;
}

/** Lo que el usuario decidió sobre las citas al reintentar la suspensión o el bloqueo. */
export interface Resolucion {
  cancelarCitas?: boolean;
  motivo?: string;
}

export interface SolicitudBloqueo {
  /** Verbo con el que se nombra la operación en el diálogo. */
  accion: 'bloquear' | 'suspender' | 'deshabilitar' | 'desactivar' | 'registrar el feriado';
  /** Motivo ya escrito en el formulario; en el diálogo se puede completar. */
  motivo: string;
  /** Indica si un especialista quedará sin atención ese día: ahí no se puede reagendar. */
  afecta: (especialistaId: string, fecha: string) => boolean;
  /** Envía la suspensión o el bloqueo; conserva los datos del formulario original. */
  enviar: (resolucion: Resolucion) => Promise<void>;
}

export interface Pendiente {
  citas: CitaPendiente[];
  solicitud: SolicitudBloqueo;
}

/** Afectación por especialistas y días civiles; sin lista son todos y sin `hasta`, todos los siguientes. */
export function afectacion(especialistaIds: string[] | null, desde: string, hasta?: string) {
  return (especialistaId: string, fecha: string) =>
    (!especialistaIds || especialistaIds.includes(especialistaId)) && fecha >= desde && (!hasta || fecha <= hasta);
}

function citasDelError(error: unknown): CitaPendiente[] | null {
  if (!(error instanceof ApiError) || error.data?.codigo !== 'CITAS_PENDIENTES') return null;
  return Array.isArray(error.data.citas) ? error.data.citas : null;
}

/**
 * Intenta suspender o bloquear; si el servidor responde que hay citas por atender, las deja en
 * `pendiente` para que el usuario las cancele o reagende y se reintente sin rellenar el formulario.
 */
export function useCitasPendientes() {
  const [pendiente, setPendiente] = useState<Pendiente | null>(null);
  const [procesando, setProcesando] = useState(false);

  const intentar = async (solicitud: SolicitudBloqueo, resolucion: Resolucion = {}) => {
    setProcesando(true);
    try {
      await solicitud.enviar(resolucion);
      setPendiente(null);
    } catch (error) {
      const citas = citasDelError(error);
      if (citas) setPendiente({ citas, solicitud });
      else toast.error(error instanceof Error ? error.message : 'No se pudo completar la operación');
    } finally {
      setProcesando(false);
    }
  };

  return {
    pendiente,
    procesando,
    intentar,
    cerrar: () => setPendiente(null),
    quitar: (ids: Set<string>) => setPendiente((actual) =>
      actual && { ...actual, citas: actual.citas.filter((cita) => !ids.has(cita.id)) }),
  };
}

export type ControlCitasPendientes = ReturnType<typeof useCitasPendientes>;
