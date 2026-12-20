'use client';

import { toast } from 'sonner';
import { useCarga } from '@/hooks/useCarga';
import { especialistasApi } from '@/lib/api/especialistas.api';
import { nombreVisible } from '@/lib/nombres-persona';
import ReagendarDiaModal, { type CitaDia } from '../ReagendarDiaModal';
import type { CitaPendiente, SolicitudBloqueo } from './citas-pendientes';

interface Props {
  citas: CitaPendiente[];
  afecta: SolicitudBloqueo['afecta'];
  motivo: string;
  onAplicadas: (ids: Set<string>) => void;
  onClose: () => void;
  onComplete: () => void;
}

function aCitaDia(c: CitaPendiente): CitaDia {
  return {
    id: c.id,
    fecha: c.fecha.slice(0, 10),
    paciente: nombreVisible(c.paciente ?? {}),
    pacienteIdentificacion: c.paciente?.numeroIdentificacion,
    horaInicio: c.horaInicio,
    horaFin: c.horaFin,
    duracionMinutos: c.duracionMinutos,
    especialidad: c.especialidad,
    estado: c.estado,
    consultaEnBorrador: c.consultaEnBorrador,
    especialistaId: c.especialistaId,
    especialista: nombreVisible(c.especialista ?? {}),
  };
}

/** Abre el reagendamiento del calendario con las citas que impiden suspender o bloquear. */
export default function ReagendarCitasAfectadas({ citas, afecta, motivo, onAplicadas, onClose, onComplete }: Props) {
  const { datos } = useCarga('especialistas:reagendar-afectadas', () => especialistasApi.getAll(), {
    alError: (e) => toast.error(e.message),
  });
  if (!datos) return null;
  const conCitas = new Set(citas.map((c) => c.especialistaId));
  // Quien ya está suspendido solo aparece si tiene citas que mover.
  const especialistas = datos.filter((u) => u.especialista
    && (conCitas.has(u.especialista.id) || (u.especialista.estado ?? 'HABILITADO') === 'HABILITADO'));

  return (
    <ReagendarDiaModal
      citas={citas.map(aCitaDia)}
      afecta={afecta}
      motivo={motivo}
      especialistas={especialistas}
      onAplicadas={onAplicadas}
      onClose={onClose}
      onComplete={onComplete}
    />
  );
}
