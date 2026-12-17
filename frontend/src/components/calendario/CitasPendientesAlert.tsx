import { AlertCircle, CalendarClock, Trash2 } from 'lucide-react';
import { cantidadConUnidad, cn, getEstadoCitaColor } from '@/lib/utils';
import { nombreVisible } from '@/lib/nombres-persona';

export interface CitaPendiente {
  id: string;
  fecha: string;
  horaInicio: string;
  horaFin: string;
  estado?: string;
  paciente: { nombres: string; apellidos: string };
  especialista: { nombres: string; apellidos: string };
}

/** Citas que impiden bloquear tal cual: se reagendan primero o se cancelan junto con el bloqueo. */
export function CitasPendientesAlert({
  citas, onCancelar, onReagendar, saving,
}: {
  citas: CitaPendiente[];
  onCancelar: () => void;
  onReagendar: () => void;
  saving: boolean;
}) {
  return (
    <div className="aviso aviso-advertencia p-4 space-y-3">
      <div className="flex items-start gap-2">
        <AlertCircle size={18} className="text-warning-600 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-medium text-warning-900">Citas pendientes encontradas</p>
          <p className="text-xs text-warning-700">Hay {cantidadConUnidad(citas.length, 'cita pendiente', 'citas pendientes')} para el día seleccionado.</p>
        </div>
      </div>
      <div className="border rounded-lg overflow-hidden bg-white max-h-40 overflow-y-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-neutral-50 text-left">
              <th className="px-3 py-2 text-xs font-semibold text-neutral-600">Paciente</th>
              <th className="px-3 py-2 text-xs font-semibold text-neutral-600">Especialista</th>
              <th className="px-3 py-2 text-xs font-semibold text-neutral-600">Hora</th>
              <th className="px-3 py-2 text-xs font-semibold text-neutral-600">Estado</th>
            </tr>
          </thead>
          <tbody>
            {citas.slice(0, 20).map((c) => (
              <tr key={c.id} className="border-t">
                <td className="px-3 py-2">{nombreVisible(c.paciente ?? {})}</td>
                <td className="px-3 py-2">{nombreVisible(c.especialista ?? {})}</td>
                <td className="px-3 py-2">{c.horaInicio?.substring(0, 5)} – {c.horaFin?.substring(0, 5)}</td>
                <td className="px-3 py-2">
                  <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium', getEstadoCitaColor(c.estado || ''))}>
                    {c.estado || '—'}
                  </span>
                </td>
              </tr>
            ))}
            {citas.length > 20 && (
              <tr className="border-t">
                <td colSpan={4} className="px-3 py-2 text-center text-xs text-neutral-400">
                  ...y {citas.length - 20} más
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-2">
        <button onClick={onReagendar} className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-white border border-warning-300 text-warning-700 text-sm font-medium rounded-lg hover:bg-warning-100">
          <CalendarClock size={16} /> Reagendar citas primero
        </button>
        <button onClick={onCancelar} disabled={saving} className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-orange-600 text-white text-sm font-medium rounded-lg hover:bg-orange-700 disabled:opacity-50">
          <Trash2 size={16} /> {saving ? 'Procesando...' : 'Cancelar citas y bloquear'}
        </button>
      </div>
    </div>
  );
}
