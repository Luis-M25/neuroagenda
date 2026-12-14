'use client';

import { useId } from 'react';
import { ArrowRight, Check, ChevronDown, Search } from 'lucide-react';
import { limiteTexto } from '@/components/forms/limites-texto';
import { Button } from '@/components/ui/button';
import { addDaysStr, cn, ESTADOS_CITA, getEstadoCitaColor, hoyEcuador } from '@/lib/utils';
import type { UsuarioConEspecialista } from '@/types/especialista';

interface AppointmentFiltersProps {
  filtroFechaInicio: string;
  filtroFechaFin: string;
  filtroEspecialidad: string;
  filtroEspecialista: string;
  filtroEstado: string;
  filtroPaciente: string;
  especialidades: string[];
  especialistas: UsuarioConEspecialista[];
  onFechaInicioChange: (v: string) => void;
  onFechaFinChange: (v: string) => void;
  onEspecialidadChange: (v: string) => void;
  onEspecialistaChange: (v: string) => void;
  onEstadoChange: (v: string) => void;
  onPacienteChange: (v: string) => void;
  onFiltrar: () => void;
  onLimpiar: () => void;
}

const etiqueta = 'text-sm font-medium text-neutral-700 sm:text-xs';
const campo = cn('flex min-w-0 flex-col gap-1', etiqueta);
const enfoque = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-800';
const control = cn('h-11 w-full min-w-0 rounded-lg border border-neutral-500 bg-white px-2 text-base font-normal text-neutral-900 sm:h-8 sm:text-sm',
  'disabled:border-neutral-200 disabled:bg-neutral-50 disabled:text-neutral-600', enfoque,
);
const accion = cn('h-11 px-3 transition-colors sm:h-8 sm:py-1', enfoque);
const limiteBusqueda = limiteTexto({ type: 'search' });

export default function AppointmentFilters({
  filtroFechaInicio, filtroFechaFin, filtroEspecialidad, filtroEspecialista,
  filtroEstado, filtroPaciente, especialidades, especialistas,
  onFechaInicioChange, onFechaFinChange, onEspecialidadChange,
  onEspecialistaChange, onEstadoChange, onPacienteChange, onFiltrar, onLimpiar,
}: AppointmentFiltersProps) {
  const id = useId();

  function seleccionarRango(inicio: string, fin: string) {
    onFechaInicioChange(inicio);
    onFechaFinChange(fin);
  }

  function seleccionarSemana() {
    const hoy = hoyEcuador();
    const diaSemana = new Date(`${hoy}T00:00:00Z`).getUTCDay();
    const lunes = addDaysStr(hoy, -((diaSemana + 6) % 7));
    seleccionarRango(lunes, addDaysStr(lunes, 6));
  }

  return (
    <details open className="group rounded-xl border border-neutral-200 bg-white p-3 shadow-sm [container-type:inline-size] sm:px-4 sm:py-2">
      <summary id={`${id}-titulo`} className={cn(
        'flex min-h-7 w-fit cursor-pointer list-none items-center gap-1.5 rounded text-sm font-semibold text-neutral-900 sm:min-h-6 [&::-webkit-details-marker]:hidden', enfoque,
      )}>
        <ChevronDown size={15} aria-hidden="true" className="-rotate-90 group-open:rotate-0" />
        Filtros de búsqueda
      </summary>
      <form
        aria-labelledby={`${id}-titulo`}
        onSubmit={(event) => { event.preventDefault(); onFiltrar(); }}
        className="mt-1.5 space-y-2"
      >
        <div className="grid items-start gap-x-3 gap-y-2 [@container(min-width:52rem)]:grid-cols-2">
          <div className={campo}>
            <label htmlFor={`${id}-paciente`}>Buscar paciente</label>
            <span className="relative">
              <Search aria-hidden="true" size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-neutral-600" />
              <input id={`${id}-paciente`} type="search" value={filtroPaciente} onChange={(e) => onPacienteChange(e.target.value)}
                maxLength={limiteBusqueda} placeholder="Nombre o identificación" className={cn(control, 'block pl-8')} />
            </span>
          </div>
          <fieldset className="min-w-0">
            <legend className={cn('mb-1', etiqueta)}>Rango de fechas</legend>
            <div className="flex flex-wrap items-center gap-2">
              <div className="grid min-w-0 flex-1 basis-[17rem] items-center gap-1.5 [@container(min-width:19rem)]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                <input aria-label="Fecha inicial" type="date" value={filtroFechaInicio}
                  onChange={(e) => onFechaInicioChange(e.target.value)} className={control} />
                <ArrowRight aria-hidden="true" size={14} className="hidden text-neutral-600 [@container(min-width:19rem)]:block" />
                <input aria-label="Fecha final" type="date" value={filtroFechaFin}
                  onChange={(e) => onFechaFinChange(e.target.value)} className={control} />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button type="button" variant="outline" size="sm" className={cn(accion, 'border-neutral-500 px-2')}
                  onClick={() => { const hoy = hoyEcuador(); seleccionarRango(hoy, hoy); }}>Hoy</Button>
                <Button type="button" variant="outline" size="sm" className={cn(accion, 'border-neutral-500 px-2')}
                  onClick={seleccionarSemana}>Esta semana</Button>
              </div>
            </div>
          </fieldset>
        </div>
        <div className="grid gap-x-3 gap-y-2 [@container(min-width:19rem)]:grid-cols-2 [@container(min-width:49rem)]:grid-cols-4">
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
              {especialistas.map(({ especialista }) => especialista && (
                <option key={especialista.id} value={especialista.id}>{especialista.nombres} {especialista.apellidos}</option>
              ))}
            </select>
          </div>
          <div className={campo}>
            <label htmlFor={`${id}-estado`}>Estado de la cita</label>
            <select id={`${id}-estado`} value={filtroEstado} onChange={(e) => onEstadoChange(e.target.value)} className={control}>
              <option value="">Todos</option>
              {ESTADOS_CITA.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
            </select>
          </div>
          <div className="flex flex-wrap justify-end gap-2 self-end">
            <Button type="button" variant="outline" aria-label="Limpiar filtros" onClick={onLimpiar}
              className={cn(accion, 'border-neutral-500')}>
              <span>Limpiar<span className="hidden sm:inline"> filtros</span></span>
            </Button>
            <Button type="submit" className={cn(accion, 'bg-primary-800 hover:bg-primary-900')}>Filtrar</Button>
          </div>
        </div>
        <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-1">
          {ESTADOS_CITA.map(({ value, label }) => {
            const activo = filtroEstado === value;
            return (
              <button key={value} type="button" aria-pressed={activo} onClick={() => onEstadoChange(activo ? '' : value)}
                className={cn('flex min-h-7 items-center gap-1 rounded-full px-2 text-xs font-medium sm:min-h-6', getEstadoCitaColor(value),
                  activo && 'ring-1 ring-current', enfoque)}>
                {activo && <Check size={12} aria-hidden="true" />}
                {label}
              </button>
            );
          })}
        </div>
      </form>
    </details>
  );
}
