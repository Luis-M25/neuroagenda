'use client';

import { ArrowRight, Check } from 'lucide-react';
import { nombreVisible } from '@/lib/nombres-persona';
import { Button } from '@/components/ui/button';
import { addDaysStr, cn, ESTADOS_CITA, getEstadoCitaColor, hoyEcuador } from '@/lib/utils';
import type { UsuarioConEspecialista } from '@/types/especialista';
import { BuscarFiltro, controlFiltro, etiquetaFiltro, focoFiltro, PanelFiltrosCompacto, SelectorFiltro } from '../../components/PanelFiltrosCompacto';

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

const accion = cn('h-11 px-3 transition-colors sm:h-8 sm:py-1', focoFiltro);

export default function AppointmentFilters({
  filtroFechaInicio, filtroFechaFin, filtroEspecialidad, filtroEspecialista,
  filtroEstado, filtroPaciente, especialidades, especialistas,
  onFechaInicioChange, onFechaFinChange, onEspecialidadChange,
  onEspecialistaChange, onEstadoChange, onPacienteChange, onFiltrar, onLimpiar,
}: AppointmentFiltersProps) {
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
    <PanelFiltrosCompacto onFiltrar={onFiltrar}>
        <div className="grid items-start gap-x-3 gap-y-2 [@container(min-width:52rem)]:grid-cols-2">
          <BuscarFiltro etiqueta="Buscar paciente" value={filtroPaciente} onChange={onPacienteChange} placeholder="Nombre o identificación" />
          <fieldset className="min-w-0">
            <legend className={cn('mb-1', etiquetaFiltro)}>Rango de fechas</legend>
            <div className="flex flex-wrap items-center gap-2">
              <div className="grid min-w-0 flex-1 basis-68 items-center gap-1.5 [@container(min-width:19rem)]:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                <input aria-label="Fecha inicial" type="date" value={filtroFechaInicio}
                  onChange={(e) => onFechaInicioChange(e.target.value)} className={controlFiltro} />
                <ArrowRight aria-hidden="true" size={14} className="hidden text-neutral-600 [@container(min-width:19rem)]:block" />
                <input aria-label="Fecha final" type="date" value={filtroFechaFin}
                  onChange={(e) => onFechaFinChange(e.target.value)} className={controlFiltro} />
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
          <SelectorFiltro etiqueta="Especialidad" value={filtroEspecialidad} onChange={onEspecialidadChange} disabled={!!filtroEspecialista}>
            <option value="">Todas</option>
            {especialidades.map((e) => <option key={e} value={e}>{e}</option>)}
          </SelectorFiltro>
          <SelectorFiltro etiqueta="Especialista" value={filtroEspecialista} onChange={onEspecialistaChange}>
            <option value="">Todos</option>
            {especialistas.map(({ especialista }) => especialista && (
              <option key={especialista.id} value={especialista.id}>{nombreVisible(especialista)}</option>
            ))}
          </SelectorFiltro>
          <SelectorFiltro etiqueta="Estado de la cita" value={filtroEstado} onChange={onEstadoChange}>
            <option value="">Todos</option>
            {ESTADOS_CITA.map((e) => <option key={e.value} value={e.value}>{e.label}</option>)}
          </SelectorFiltro>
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
                  activo && 'ring-1 ring-current', focoFiltro)}>
                {activo && <Check size={12} aria-hidden="true" />}
                {label}
              </button>
            );
          })}
        </div>
    </PanelFiltrosCompacto>
  );
}
