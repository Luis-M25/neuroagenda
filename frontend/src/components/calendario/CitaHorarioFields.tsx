import type { EditFormCita } from '@/types/api';
import { horaFinCita } from '@/lib/duracion-cita';

export function CitaHorarioFields({ form, cambioTurno, editable, onChange }: {
  form: EditFormCita;
  cambioTurno: boolean;
  editable: boolean;
  onChange: (form: EditFormCita) => void;
}) {
  const inputClass = 'w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm disabled:bg-neutral-50 disabled:text-neutral-500';
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className="block text-xs font-medium text-neutral-600">
        Hora de inicio
        <input type="time" value={form.horaInicio} disabled={!editable} className={`mt-1 ${inputClass}`}
          onChange={(event) => {
            const horaInicio = event.target.value;
            onChange({ ...form, horaInicio, horaFin: horaFinCita(horaInicio) });
          }} />
      </label>
      <label className="block text-xs font-medium text-neutral-600">
        Hora de fin {cambioTurno && '· 1 hora'}
        <input type="time" readOnly value={cambioTurno ? horaFinCita(form.horaInicio) : form.horaFin}
          className={`mt-1 bg-neutral-50 ${inputClass}`} />
      </label>
    </div>
  );
}
