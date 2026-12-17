'use client';

import { useEffect, useState } from 'react';
import { confirmar } from '@/components/ui/confirmar';
import { formatDate } from '@/lib/utils';

const SIN_ATENDER = ['PENDIENTE', 'CONFIRMADA', 'EN_ESPERA'];

interface Props {
  cita: { fecha?: string; horaFin?: string };
  estado: string;
  /** La atención solo se inicia el día de la cita. */
  puedeGestionar: boolean;
  onCambiar: (estado: 'EN_ATENCION' | 'NO_ASISTIO') => void;
}

/** Fin del horario de la cita en hora de Ecuador. */
function finDeCita({ fecha, horaFin }: Props['cita']) {
  return new Date(`${fecha?.slice(0, 10)}T${horaFin?.slice(0, 5)}:00-05:00`).getTime();
}

/** Botones «Atender» y «No asistió» de una cita que aún no empieza. */
export function AccionesInicioAtencion({ cita, estado, puedeGestionar, onCambiar }: Props) {
  const fin = finDeCita(cita);
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), 30_000);
    return () => clearInterval(reloj);
  }, []);

  const termino = ahora >= fin;
  const sinAtender = SIN_ATENDER.includes(estado);

  const registrarInasistencia = async () => {
    const aceptado = await confirmar({
      titulo: '¿Registrar que el paciente no asistió?',
      mensaje: 'La inasistencia cuenta para el bloqueo del paciente y no se puede deshacer.',
      confirmar: 'Registrar inasistencia', peligro: true,
    });
    if (aceptado) onCambiar('NO_ASISTIO');
  };

  return (
    <>
      {puedeGestionar && (sinAtender || estado === 'REAGENDADA') && (
        <button type="button" onClick={() => onCambiar('EN_ATENCION')}
          className="px-4 py-2 bg-success-600 text-white text-sm rounded-lg hover:bg-success-700">
          Atender
        </button>
      )}
      {sinAtender && (
        <>
          <button type="button" onClick={registrarInasistencia} disabled={!termino}
            aria-describedby={termino ? undefined : 'aviso-inasistencia'}
            className="px-4 py-2 border border-danger-200 text-danger-700 text-sm rounded-lg hover:bg-danger-50 disabled:cursor-not-allowed disabled:opacity-50">
            No asistió
          </button>
          {!termino && Number.isFinite(fin) && (
            <span id="aviso-inasistencia" className="text-xs text-neutral-600">
              La inasistencia se habilita al terminar la cita ({formatDate(cita.fecha!)} {cita.horaFin?.slice(0, 5)}).
            </span>
          )}
        </>
      )}
    </>
  );
}
