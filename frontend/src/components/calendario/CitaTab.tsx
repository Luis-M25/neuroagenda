'use client';

import type { ReactNode } from 'react';
import { Save } from 'lucide-react';
import type { Cita, CitaFallback, EditFormCita, UsuarioConEspecialista } from '@/types/api';
import { TextoArea, TextoInput } from '@/components/forms/CampoConContador';
import { useCarga } from '@/hooks/useCarga';
import { consultoriosApi } from '@/lib/api-client';
import { nombreVisible } from '@/lib/nombres-persona';
import { cn } from '@/lib/utils';
import { CitaHorarioFields } from './CitaHorarioFields';
import { isCita } from './calendar-utils';
import { elegirEspecialidad, elegirEspecialista, erroresDeCita, especialistasDeEspecialidad } from './reglas-cita';

const control = 'w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm disabled:bg-neutral-50 disabled:text-neutral-500 aria-invalid:border-danger-400';

function Campo({ id, titulo, error, children }: { id: string; titulo: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-neutral-600 mb-1">{titulo}</label>
      {children}
      {error && <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-danger-700">{error}</p>}
    </div>
  );
}

interface Props {
  cita: Cita | CitaFallback;
  form: EditFormCita;
  cambioTurno: boolean;
  editable: boolean;
  saving: boolean;
  especialistas: UsuarioConEspecialista[];
  especialidades: string[];
  onChange: (form: EditFormCita) => void;
  onSave: () => void;
}

/** Pestaña «Cita / Especialista» del detalle: la especialidad filtra los especialistas y todo se valida al cambiar. */
export function CitaTab({ cita, form, cambioTurno, editable, saving, especialistas, especialidades, onChange, onSave }: Props) {
  const { datos: consultorios = [] } = useCarga(editable ? 'consultorios-activos' : null, () => consultoriosApi.getAll(true));
  const lugares = consultorios.map((c) => `${c.nombre} (${c.sede})`);
  const errores = editable && isCita(cita) ? erroresDeCita(form, cita) : {};
  const invalido = (campo: keyof typeof errores, id: string) => errores[campo]
    ? { 'aria-invalid': true as const, 'aria-describedby': `${id}-error` }
    : {};

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Campo id="cita-detalle-especialidad" titulo="Especialidad" error={errores.especialidad}>
          <select id="cita-detalle-especialidad" value={form.especialidad} disabled={!editable} className={control}
            {...invalido('especialidad', 'cita-detalle-especialidad')}
            onChange={(e) => onChange(elegirEspecialidad(form, e.target.value, especialistas))}>
            <option value="">Seleccione</option>
            {especialidades.map((esp) => <option key={esp} value={esp}>{esp}</option>)}
          </select>
        </Campo>
        <Campo id="cita-detalle-especialista" titulo="Especialista" error={errores.especialistaId}>
          <select id="cita-detalle-especialista" value={form.especialistaId} disabled={!editable} className={control}
            {...invalido('especialistaId', 'cita-detalle-especialista')}
            onChange={(e) => onChange(elegirEspecialista(form, e.target.value, especialistas))}>
            <option value="">Seleccione</option>
            {especialistasDeEspecialidad(especialistas, form.especialidad, form.especialistaId).map(({ especialista }) => (
              <option key={especialista.id} value={especialista.id}>{nombreVisible(especialista)}</option>
            ))}
          </select>
        </Campo>
        <Campo id="cita-detalle-fecha" titulo="Fecha" error={errores.fecha}>
          <input id="cita-detalle-fecha" type="date" value={form.fecha} disabled={!editable} className={control}
            {...invalido('fecha', 'cita-detalle-fecha')}
            onChange={(e) => onChange({ ...form, fecha: e.target.value })} />
        </Campo>
        <div>
          <CitaHorarioFields form={form} cambioTurno={cambioTurno} editable={editable} onChange={onChange} />
          {errores.horaInicio && <p role="alert" className="mt-1 text-xs text-danger-700">{errores.horaInicio}</p>}
        </div>
        <Campo id="cita-detalle-lugar" titulo="Lugar" error={errores.lugar}>
          <select id="cita-detalle-lugar" value={form.lugar} disabled={!editable} className={control}
            {...invalido('lugar', 'cita-detalle-lugar')}
            onChange={(e) => onChange({ ...form, lugar: e.target.value })}>
            <option value="">Seleccione</option>
            {form.lugar && !lugares.includes(form.lugar) && <option value={form.lugar}>{form.lugar}</option>}
            {lugares.map((lugar) => <option key={lugar} value={lugar}>{lugar}</option>)}
          </select>
        </Campo>
        <Campo id="cita-detalle-motivo" titulo="Motivo">
          <TextoInput id="cita-detalle-motivo" type="text" value={form.motivo} disabled={!editable} className={control}
            onChange={(e) => onChange({ ...form, motivo: e.target.value })} />
        </Campo>
      </div>

      {editable && isCita(cita) && (
        <>
          <Campo id="cita-detalle-notas" titulo="Notas de modificación">
            <TextoArea id="cita-detalle-notas" value={form.notasModificacion} rows={3}
              onChange={(e) => onChange({ ...form, notasModificacion: e.target.value })}
              className={cn(control, 'block')} placeholder="Indique el motivo de la modificación" />
          </Campo>
          <div className="flex justify-end pt-2">
            <button type="button" onClick={onSave} disabled={saving || Object.keys(errores).length > 0}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary-800 text-white text-sm font-medium rounded-lg hover:bg-primary-900 disabled:opacity-50 transition-colors">
              <Save size={16} />
              {saving ? 'Guardando...' : 'Guardar cambios'}
            </button>
          </div>
        </>
      )}
      {!isCita(cita) && (
        <div className="bg-warning-50 rounded-xl p-4 text-sm text-warning-700">
          No se pudieron cargar los datos completos de la cita. La edición no está disponible en este momento.
        </div>
      )}
    </div>
  );
}
