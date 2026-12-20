'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api/client';
import { formatDate } from '@/lib/utils';
import { CampoClinico } from './CampoClinico';

export interface VacunaRegistrada {
  id: string;
  nombre: string;
  fecha: string;
  observacion?: string | null;
  /** Ya no se piden, pero lo guardado se sigue mostrando. */
  dosis?: string | null;
  lote?: string | null;
}

const vacio = { nombre: '', fecha: '', observacion: '' };

export function VacunasPanel({ pacienteId, vacunas, editable, onChange }: {
  pacienteId?: string;
  vacunas: VacunaRegistrada[];
  editable: boolean;
  onChange: (actualizar: (previas: VacunaRegistrada[]) => VacunaRegistrada[]) => void;
}) {
  const [form, setForm] = useState(vacio);
  const [guardando, setGuardando] = useState(false);
  const enCurso = useRef(false);
  const fechaId = useId();
  const hoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guayaquil' }).format(new Date());

  async function agregar(evento: FormEvent) {
    evento.preventDefault();
    if (!pacienteId || !form.nombre.trim() || !form.fecha || enCurso.current) return;
    if (form.fecha > hoy) {
      toast.error('La fecha de aplicación no puede ser futura.');
      return;
    }
    enCurso.current = true;
    setGuardando(true);
    try {
      const creada = await apiClient<VacunaRegistrada>(`/hce/paciente/${pacienteId}/vacunas`, {
        method: 'POST',
        body: JSON.stringify({ nombre: form.nombre.trim(), fecha: form.fecha, observacion: form.observacion.trim() || undefined }),
      });
      onChange((previas) => [...previas, creada].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))));
      setForm(vacio);
      toast.success('Vacuna registrada');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo registrar la vacuna.');
    } finally {
      enCurso.current = false;
      setGuardando(false);
    }
  }

  return (
    <div className="space-y-3">
      {editable && (
        <form onSubmit={agregar} noValidate className="space-y-3">
          <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_11rem] xl:grid-cols-[minmax(0,1fr)_11rem_minmax(0,1fr)_auto]">
            <CampoClinico etiqueta="Vacuna" value={form.nombre} onChange={(nombre) => setForm((prev) => ({ ...prev, nombre }))} disabled={guardando} linea />
            <div className="w-full max-w-44">
              <label htmlFor={fechaId} className="block text-sm font-medium mb-1">Fecha de aplicación</label>
              <input id={fechaId} type="date" max={hoy} value={form.fecha} disabled={guardando}
                onChange={(e) => setForm((prev) => ({ ...prev, fecha: e.target.value }))}
                className="block w-full border rounded-lg px-3 py-2 text-sm outline-hidden focus:ring-2 focus:ring-primary-500 disabled:bg-neutral-50" />
            </div>
            <CampoClinico etiqueta="Observación" value={form.observacion} onChange={(observacion) => setForm((prev) => ({ ...prev, observacion }))} disabled={guardando} linea />
            <Button type="submit" icon={<Plus size={14} aria-hidden="true" />} loading={guardando} disabled={!form.nombre.trim() || !form.fecha}>
              Agregar vacuna
            </Button>
          </div>
        </form>
      )}
      {vacunas.length === 0 ? <p className="text-sm text-neutral-600">Sin vacunas registradas.</p> : (
        <ul className="space-y-2">
          {vacunas.map((vacuna) => (
            <li key={vacuna.id} className="flex items-start gap-2 rounded-lg border bg-neutral-50 px-3 py-2 text-sm">
              <div className="min-w-0 flex-1 wrap-break-word">
                <p className="font-medium text-neutral-900">{vacuna.nombre}</p>
                <p className="text-xs text-neutral-600">
                  {[vacuna.fecha && formatDate(`${String(vacuna.fecha).slice(0, 10)}T00:00:00.000Z`), vacuna.dosis, vacuna.lote && `Lote ${vacuna.lote}`]
                    .filter(Boolean).join(' · ')}
                </p>
                {vacuna.observacion && <p className="whitespace-pre-wrap text-neutral-700">{vacuna.observacion}</p>}
              </div>
              <BotonRegistro entidad="Vacuna" id={vacuna.id} titulo={`vacuna ${vacuna.nombre}`} datos={vacuna} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
