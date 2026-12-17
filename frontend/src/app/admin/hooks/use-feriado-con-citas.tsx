'use client';

import { CitasPendientesAlert } from '@/components/calendario/CitasPendientesAlert';
import { afectacion, useCitasPendientes, type Resolucion } from '@/components/calendario/bloqueo/citas-pendientes';

/** Guarda un feriado; si el día tiene citas, pide cancelarlas o reagendarlas y reintenta. */
export function useFeriadoConCitas() {
  const citas = useCitasPendientes();
  const guardarFeriado = (fecha: string, enviar: (resolucion: Resolucion) => Promise<void>) => citas.intentar({
    accion: 'registrar el feriado',
    motivo: '',
    afecta: afectacion(null, fecha, fecha),
    enviar,
  });
  return { guardarFeriado, dialogoCitas: <CitasPendientesAlert control={citas} /> };
}
