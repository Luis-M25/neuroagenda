'use client';

import { useId } from 'react';
import { Search } from 'lucide-react';
import { TextoInput } from '@/components/forms/CampoConContador';
import { Button } from '@/components/ui/button';
import { cn, ESTADOS_CITA, getEstadoCitaColor } from '@/lib/utils';

interface AppointmentFiltersProps {
  filtroFechaInicio: string;
  filtroFechaFin: string;
  filtroEspecialidad: string;
  filtroEspecialista: string;
  filtroEstado: string;
  filtroPaciente: string;
  especialidades: string[];
  especialistas: any[];
  onFechaInicioChange: (v: string) => void;
  onFechaFinChange: (v: string) => void;
  onEspecialidadChange: (v: string) => void;
  onEspecialistaChange: (v: string) => void;
  onEstadoChange: (v: string) => void;
  onPacienteChange: (v: string) => void;
  onFiltrar: () => void;
  onLimpiar: () => void;
}

const campo = 'flex min-w-0 flex-col gap-1 text-sm font-medium text-neutral-700';
const enfoque = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-800';
const control = cn('h-11 w-full min-w-0 rounded-lg border border-neutral-500 bg-white px-2.5 text-base font-normal text-neutral-900 sm:h-10 sm:text-sm',
  'disabled:border-neutral-200 disabled:bg-neutral-50 disabled:text-neutral-600', enfoque,
);

export default function AppointmentFilters({
  filtroFechaInicio, filtroFechaFin, filtroEspecialidad, filtroEspecialista,
  filtroEstado, filtroPaciente, especialidades, especialistas,
  onFechaInicioChange, onFechaFinChange, onEspecialidadChange,
  onEspecialistaChange, onEstadoChange, onPacienteChange, onFiltrar, onLimpiar,
}: AppointmentFiltersProps) {
  const id = useId();

  return (
    <section className="rounded-xl border border-neutral-200 bg-white p-3 shadow-sm [container-type:inline-size] sm:p-4">
      <h2 id={`${id}-titulo`} className="mb-3 text-base font-semibold text-neutral-900">Filtros de citas</h2>
      <form
        aria-labelledby={`${id}-titulo`}
        onSubmit={(event) => { event.preventDefault(); onFiltrar(); }}
        className="grid items-start gap-x-3 gap-y-2.5 [@container(min-width:19rem)]:grid-cols-2 [@container(min-width:46rem)]:grid-cols-4"
      >
        <div className={cn(campo, 'col-span-full [@container(min-width:46rem)]:col-span-2')}>
          <label htmlFor={`${id}-paciente`}>Buscar paciente</label>
          <span className="relative">
            <Search aria-hidden="true" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-600" />
            <TextoInput id={`${id}-paciente`} type="search" value={filtroPaciente} onChange={(e) => onPacienteChange(e.target.value)}
              placeholder="Nombre o identificación" className={cn(control, 'pl-9')} />
          </span>
        </div>
        <div className={campo}>
          <label htmlFor={`${id}-desde`}>Fecha inicial</label>
          <input id={`${id}-desde`} type="date" value={filtroFechaInicio} onChange={(e) => onFechaInicioChange(e.target.value)} className={control} />
        </div>
        <div className={campo}>
          <label htmlFor={`${id}-hasta`}>Fecha final</label>
          <input id={`${id}-hasta`} type="date" value={filtroFechaFin} onChange={(e) => onFechaFinChange(e.target.value)} className={control} />
        </div>
        <div className={campo}>
          <label htmlFor={`${id}-especialidad`}>Especialidad</label>
          <select id={`${id}-especialidad`} value={filtroEspecialidad} onChange={(e) => onEspecialidadChange(e.target.value)} disabled={!!filtroEspecialista} className={control}>
            <option value="">Todas</option>
            {especialidades.map((e) => <option key={e} value={e}>{e}</option>)}
          </select>
        </div>
        <div className={campo}>
          <label htmlFor={`${id}-especialista`}>Especialista</label>
          <select id={`${id}-especialista`} value={filtroEspecialista} onChange={(e) => onEspecialistaChange(e.target.value)} className={control}>
            <option value="">Todos</option>
            {especialistas.map((e) => <option key={e.especialista?.id} value={e.especialista?.id}>{e.especialista?.nombres} {e.especialista?.apellidos}</option>)}
          </select>
        </div>
        <div className={campo}>
          <label htmlFor={`${id}-estado`}>Estado de la cita</label>
          <select id={`${id}-estado`} value={filtroEstado} onChange={(e) => onEstadoChange(e.target.value)} className={control}>
            <option value="">Todos</option>
            {ESTADOS_CITA.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
          </select>
        </div>
        <div className="col-span-full flex flex-wrap items-center justify-end gap-2 self-end [@container(min-width:19rem)]:col-span-1">
          <Button type="button" variant="outline" aria-label="Limpiar filtros" onClick={onLimpiar}
            className={cn('h-11 border-neutral-500 px-3 transition-colors sm:h-10', enfoque)}>Limpiar</Button>
          <Button type="submit" className={cn('h-11 bg-primary-800 px-3 transition-colors hover:bg-primary-900 sm:h-10', enfoque)}>Filtrar</Button>
        </div>
      </form>
      <details className="mt-3 border-t border-neutral-200 pt-1">
        <summary className={cn('w-fit cursor-pointer rounded py-1.5 text-sm font-medium text-neutral-700', enfoque)}>
          Referencia de estados
        </summary>
        <ul className="flex flex-wrap gap-1.5 pb-1 pt-1" aria-label="Colores de los estados">
          {ESTADOS_CITA.map((e) => (
            <li key={e.value} className={cn('rounded-full px-2 py-0.5 text-xs font-medium', getEstadoCitaColor(e.value))}>
              {e.label}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
