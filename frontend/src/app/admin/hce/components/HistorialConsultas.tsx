'use client';

import { useState, type SelectHTMLAttributes } from 'react';
import {
  ArrowDownUp,
  CalendarDays,
  ChevronDown,
  Filter,
  Layers3,
  Search,
  type LucideIcon,
} from 'lucide-react';
import { ROUTES } from '@/lib/routes';
import { cn } from '@/lib/utils';
import {
  fechaConsulta,
  resumenConsulta,
  type ConsultaHCE,
} from './consulta-hce';
import { TarjetaConsulta } from './TarjetaConsulta';

type Orden = 'asc' | 'desc';
type EstadoFiltro = 'todos' | 'firmadas' | 'proceso';
type PeriodoFiltro = 'todos' | 'mes' | 'tres-meses' | 'anio';

const claseFiltro = 'min-h-8 w-full min-w-0 rounded-md border border-neutral-300 bg-white pl-8 text-sm text-neutral-800 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-800';
const claseIconoFiltro = 'pointer-events-none absolute top-1/2 -translate-y-1/2 text-neutral-600';

type Props = {
  consultas: ConsultaHCE[];
  especialistaId?: string;
  pacienteId: string;
  /** Dirección de las consultas cuando el historial se muestra fuera de administración. */
  base?: string;
};

export function HistorialConsultas({ consultas, especialistaId, pacienteId, base }: Props) {
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState<EstadoFiltro>('todos');
  const [periodo, setPeriodo] = useState<PeriodoFiltro>('todos');
  const [orden, setOrden] = useState<Orden>('desc');
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [resumenAbierto, setResumenAbierto] = useState<string | null>(null);
  const opcionesActivas = Number(estado !== 'todos') + Number(periodo !== 'todos') + Number(orden !== 'desc');
  const consultasHref = base ?? (especialistaId
    ? `${ROUTES.admin.hceEspecialistas}/${encodeURIComponent(especialistaId)}/pacientes/${encodeURIComponent(pacienteId)}/consultas`
    : `${ROUTES.admin.pacientes}/${encodeURIComponent(pacienteId)}/hce`);

  const cronologicas = [...consultas]
    .sort((a, b) => fechaConsulta(a.createdAt) - fechaConsulta(b.createdAt) || a.id.localeCompare(b.id))
    .map((consulta, indice) => ({ consulta, numeroHce: indice + 1 }));
  const termino = busqueda.trim().toLocaleLowerCase('es');
  const filtradas = cronologicas.filter(({ consulta }) => {
    const coincideEstado = estado === 'todos'
      || (estado === 'firmadas' && consulta.firmada)
      || (estado === 'proceso' && !consulta.firmada);
    if (!coincideEstado || !estaEnPeriodo(consulta.createdAt, periodo)) return false;
    return !termino || [
      consulta.motivoConsulta,
      consulta.especialista?.especialidad,
      !especialistaId && consulta.especialista?.nombres,
      !especialistaId && consulta.especialista?.apellidos,
      resumenConsulta(consulta),
    ].filter(Boolean).join(' ').toLocaleLowerCase('es').includes(termino);
  });
  const ordenadas = orden === 'asc' ? filtradas : [...filtradas].reverse();
  const hayMenosResultados = filtradas.length < consultas.length;

  return (
    <section aria-labelledby="historial-consultas-titulo" className="rounded-xl border border-neutral-200 bg-white px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <h2 id="historial-consultas-titulo" className="flex items-center gap-1.5 font-bold leading-tight tracking-tight">
          <Layers3 size={17} aria-hidden="true" className="shrink-0 text-primary-800" />
          Historial cronológico ({consultas.length})
        </h2>

        <div className="flex min-w-0 flex-[1_1_17rem] items-center gap-1.5 sm:flex-[0_1_21rem]">
          <div className="relative min-w-0 flex-1">
            <Search size={16} aria-hidden="true" className={`${claseIconoFiltro} left-2.5`} />
            <input
              type="search"
              aria-label="Buscar en el historial"
              value={busqueda}
              onChange={(event) => setBusqueda(event.target.value)}
              placeholder="Buscar atención"
              className={`${claseFiltro} pr-2 placeholder:text-neutral-600`}
            />
          </div>

          <button
            type="button"
            aria-expanded={mostrarFiltros}
            aria-controls="filtros-historial"
            onClick={() => setMostrarFiltros((valor) => !valor)}
            className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-md border border-neutral-300 bg-white px-2 text-xs font-semibold text-primary-900 hover:bg-primary-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-800"
          >
            <Filter size={14} aria-hidden="true" />
            Filtros{opcionesActivas > 0 ? ` (${opcionesActivas})` : ''}
          </button>
        </div>
      </div>

      <div id="filtros-historial" hidden={!mostrarFiltros}>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-3">
          <SelectorFiltro
            etiqueta="Filtrar por estado"
            icono={Filter}
            value={estado}
            onChange={(event) => setEstado(event.target.value as EstadoFiltro)}
          >
            <option value="todos">Todos los estados</option>
            <option value="firmadas">Firmadas</option>
            <option value="proceso">En proceso</option>
          </SelectorFiltro>

          <SelectorFiltro
            etiqueta="Filtrar por fecha"
            icono={CalendarDays}
            value={periodo}
            onChange={(event) => setPeriodo(event.target.value as PeriodoFiltro)}
          >
            <option value="todos">Todas las fechas</option>
            <option value="mes">Este mes</option>
            <option value="tres-meses">Últimos 3 meses</option>
            <option value="anio">Este año</option>
          </SelectorFiltro>

          <SelectorFiltro
            etiqueta="Ordenar por fecha"
            icono={ArrowDownUp}
            value={orden}
            onChange={(event) => setOrden(event.target.value as Orden)}
          >
            <option value="desc">Más recientes primero</option>
            <option value="asc">Más antiguas primero</option>
          </SelectorFiltro>
        </div>
      </div>

      <p role="status" className={hayMenosResultados ? 'mt-1 text-xs text-neutral-700' : 'sr-only'}>
        {hayMenosResultados ? `${filtradas.length} de ${consultas.length} atenciones` : ''}
      </p>

      <div className="mt-2">
        {ordenadas.length === 0 ? (
          <div className="rounded-lg border border-dashed border-neutral-300 bg-neutral-50 px-3 py-4 text-center">
            <p className="text-sm font-semibold text-neutral-800">
              {consultas.length ? 'No hay atenciones que coincidan' : 'Sin atenciones registradas'}
            </p>
            {consultas.length > 0 && (
              <p className="mt-1 text-sm text-neutral-600">Ajuste la búsqueda o los filtros aplicados.</p>
            )}
          </div>
        ) : (
          <ol role="list" className="space-y-1.5">
            {ordenadas.map(({ consulta, numeroHce }) => {
              const href = `${consultasHref}/${encodeURIComponent(consulta.id)}`;

              return (
                <li key={consulta.id} className="group sm:grid sm:grid-cols-[0.5rem_minmax(0,1fr)] sm:gap-2">
                  <div aria-hidden="true" className="relative hidden sm:block">
                    <span className="absolute left-1/2 top-4 h-[calc(100%+0.375rem)] w-px -translate-x-1/2 bg-primary-300 group-last:hidden" />
                    <span className="absolute left-1/2 top-4 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-800" />
                  </div>

                  <TarjetaConsulta
                    consulta={consulta}
                    numeroHce={numeroHce}
                    href={href}
                    mostrarEspecialista={!especialistaId}
                    resumenAbierto={resumenAbierto === consulta.id}
                    onAlternarResumen={() => setResumenAbierto((actual) => actual === consulta.id ? null : consulta.id)}
                  />
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}

function SelectorFiltro({ etiqueta, icono: Icono, children, ...props }: SelectHTMLAttributes<HTMLSelectElement> & {
  etiqueta: string;
  icono: LucideIcon;
}) {
  return (
    <div className="relative">
      <Icono size={16} aria-hidden="true" className={`${claseIconoFiltro} left-2.5`} />
      <select {...props} aria-label={etiqueta} className={cn(claseFiltro, 'appearance-none pr-8 forced-colors:appearance-auto')}>
        {children}
      </select>
      <ChevronDown size={16} aria-hidden="true" className={`${claseIconoFiltro} right-2.5 forced-colors:hidden`} />
    </div>
  );
}

function estaEnPeriodo(valor: string, periodo: PeriodoFiltro): boolean {
  if (periodo === 'todos') return true;
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return false;
  const ahora = new Date();

  if (periodo === 'mes') {
    return fecha.getUTCFullYear() === ahora.getUTCFullYear()
      && fecha.getUTCMonth() === ahora.getUTCMonth();
  }
  if (periodo === 'anio') return fecha.getUTCFullYear() === ahora.getUTCFullYear();

  const limite = new Date(ahora);
  limite.setUTCMonth(limite.getUTCMonth() - 3);
  return fecha >= limite;
}
