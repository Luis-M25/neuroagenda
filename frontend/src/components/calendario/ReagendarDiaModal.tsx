'use client';

import { useState } from 'react';
import { citasApi } from '@/lib/api-client';
import { useCarga } from '@/hooks/useCarga';
import { X, CalendarClock } from 'lucide-react';
import OpcionesIniciales from './anulacion/OpcionesIniciales';
import CancelarTodasCitas from './anulacion/CancelarTodasCitas';
import ReagendarCitasHoy from './anulacion/ReagendarCitasHoy';
import ReagendamientoAuto from './anulacion/ReagendamientoAuto';
import { nombreVisible } from '@/lib/nombres-persona';
import { TextoInput } from '@/components/forms/CampoConContador';
import type { Afecta } from './anulacion/turnos-semana';
import { ReasignarEspecialistas } from './bloqueo/ReasignarEspecialistas';

export interface CitaDia {
  id: string;
  fecha: string;
  paciente: string;
  pacienteIdentificacion?: string;
  horaInicio: string;
  horaFin: string;
  duracionMinutos: number;
  especialidad: string;
  estado: string;
  especialistaId: string;
  especialista: string;
  consultaEnBorrador?: boolean;
}

interface Props {
  /** Día del calendario cuyas citas se cargan. */
  fecha?: string;
  /** Alternativa a `fecha`: citas concretas, quizá de varios días, que impiden suspender o bloquear. */
  citas?: CitaDia[];
  afecta?: Afecta;
  /** Al suspender o bloquear: motivo inicial, obligatorio para las citas que se cancelen aquí. */
  motivo?: string;
  especialistaId?: string;
  especialistas?: any[];
  onAplicadas?: (ids: Set<string>) => void;
  onClose: () => void;
  onComplete: () => void;
}

type Opcion = 'reagendar' | 'cancelar' | 'auto' | null;

const SIN_CITAS: CitaDia[] = [];
const ESTADOS_INACTIVOS = ['CANCELADA', 'REAGENDADA', 'ATENDIDA', 'NO_ASISTIO', 'EN_ATENCION'];

async function cargarCitasDia(fecha: string): Promise<CitaDia[]> {
  const params: any = { fechaInicio: fecha, fechaFin: fecha };
  const data = await citasApi.getAll(params);
  return data
    .filter((c: any) => !ESTADOS_INACTIVOS.includes(c.estado))
    .map((c: any) => ({
      id: c.id,
      fecha,
      paciente: nombreVisible(c.paciente ?? {}),
      pacienteIdentificacion: c.paciente?.numeroIdentificacion,
      horaInicio: c.horaInicio,
      horaFin: c.horaFin,
      duracionMinutos: c.duracionMinutos,
      especialidad: c.especialidad,
      estado: c.estado,
      especialistaId: c.especialistaId,
      especialista: nombreVisible(c.especialista ?? {}),
    }));
}

function fechaLabel(fecha: string): string {
  return new Date(`${fecha}T12:00:00`).toLocaleDateString('es-EC', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export default function ReagendarDiaModal({
  fecha,
  especialistaId,
  especialistas = [],
  citas,
  afecta,
  motivo,
  onAplicadas,
  onClose,
  onComplete,
}: Props) {
  // Si la consulta falla, el modal sigue abierto sin citas que reagendar.
  const { datos, cargando: loading } = useCarga(citas ? null : `citas-dia:${fecha}`, () => cargarCitasDia(fecha!));
  const originales = citas ?? datos ?? SIN_CITAS;
  const variosDias = !!citas;
  const [reasignadas, setReasignadas] = useState<Record<string, string>>({});
  const reasignar = (ids: string[], nuevo: string) =>
    setReasignadas((previas) => ({ ...previas, ...Object.fromEntries(ids.map((id) => [id, nuevo])) }));
  // Los tres flujos reciben ya las citas con quien las va a atender.
  const allCitas = originales.map((cita) => {
    const nuevo = reasignadas[cita.id];
    if (!nuevo || nuevo === cita.especialistaId) return cita;
    const esp = especialistas.map((e) => e.especialista || e).find((e) => e.id === nuevo);
    return { ...cita, especialistaId: nuevo, especialista: nombreVisible(esp ?? {}) };
  });
  const [opcion, setOpcion] = useState<Opcion>(null);
  const [motivoCitas, setMotivoCitas] = useState(motivo);

  if (!especialistas || especialistas.length === 0) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={onClose}>
        <div
          className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 text-center"
          onClick={(e) => e.stopPropagation()}
        >
          <p className="text-neutral-600 text-sm">No hay especialistas disponibles</p>
          <button
            onClick={onClose}
            className="mt-4 px-4 py-2 bg-primary-800 text-white rounded-lg text-sm"
          >
            Cerrar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={onClose}>
      <div
        className="bg-white rounded-2xl shadow-xl w-full max-w-6xl max-h-[92vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b bg-neutral-50 shrink-0">
          <div>
            <h3 className="text-base font-semibold text-neutral-900 flex items-center gap-2">
              <CalendarClock size={18} className="text-primary-600" />
              {opcion === 'reagendar'
                ? variosDias ? 'Reagendar citas afectadas' : 'Reagendar citas de hoy'
                : opcion === 'cancelar'
                  ? variosDias ? 'Cancelar todas las citas afectadas' : 'Cancelar todas las citas del día'
                  : opcion === 'auto'
                    ? 'Reagendamiento automático'
                    : variosDias ? 'Reagendar / Anular citas afectadas' : 'Reagendar / Anular día'}
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">{fecha ? fechaLabel(fecha) : 'Los días que va a bloquear aparecen sin horarios'}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-neutral-200 text-neutral-500"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1">
          {variosDias && (
            <label className="mb-4 block text-xs font-medium text-neutral-600">
              Motivo (obligatorio para cancelar citas)
              <TextoInput value={motivoCitas ?? ''} onChange={(e) => setMotivoCitas(e.target.value)} maxLength={500}
                className="mt-1 w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm font-normal" />
            </label>
          )}
          {variosDias && (
            <ReasignarEspecialistas citas={originales} especialistas={especialistas} afecta={afecta}
              elegidos={reasignadas} onElegir={reasignar} />
          )}
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
            </div>
          ) : !opcion ? (
            <OpcionesIniciales
              selectedOption={opcion}
              onSelect={setOpcion}
              citasCount={allCitas.length}
              variosDias={variosDias}
            />
          ) : opcion === 'cancelar' ? (
            <CancelarTodasCitas
              fecha={fecha}
              motivo={motivoCitas}
              allCitas={allCitas}
              onBack={() => setOpcion(null)}
              onComplete={onComplete}
            />
          ) : opcion === 'reagendar' ? (
            <ReagendarCitasHoy
              allCitas={allCitas}
              preseleccionar={variosDias}
              afecta={afecta}
              motivo={motivoCitas}
              onAplicadas={onAplicadas}
              onReasignar={variosDias ? (id, nuevo) => reasignar([id], nuevo) : undefined}
              especialistas={especialistas}
              onBack={() => setOpcion(null)}
              onComplete={onComplete}
            />
          ) : opcion === 'auto' ? (
            <ReagendamientoAuto
              // Cambiar de especialista invalida los horarios ya propuestos.
              key={JSON.stringify(reasignadas)}
              afecta={afecta}
              motivo={motivoCitas}
              onAplicadas={onAplicadas}
              allCitas={allCitas}
              onBack={() => setOpcion(null)}
              onComplete={onComplete}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
