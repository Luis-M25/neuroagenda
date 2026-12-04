import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { reportesApi } from '@/lib/api/reportes.api';
import type { FiltrosAnalitica, OpcionDiagnostico, OpcionesAnalitica } from '@/types/diagnosticos-analitica';
import { DiagnosticoCombobox } from './DiagnosticoCombobox';
import { campoAnalitica, gruposEdad, secundario, superficie } from './analitica.utils';

export const camposAvanzados = ['estado', 'firma', 'genero', 'grupoEtario', 'tipoDiagnostico'] as const;

function Selector({ label, valor, onChange, children }: {
  label: string; valor?: string; onChange: (valor?: string) => void; children: ReactNode;
}) {
  return (
    <label className="block min-w-0 space-y-1 text-sm font-medium">{label}
      <select className={campoAnalitica} value={valor ?? ''} onChange={(event) => onChange(event.target.value || undefined)}>
        {children}
      </select>
    </label>
  );
}

function elegir<T extends string>(valor: string | undefined, opciones: readonly T[]) {
  return opciones.find((opcion) => opcion === valor);
}

export function FiltrosPacientesDiagnostico({
  filtros, rangoValido, seleccionado, error, onChange, onDiagnostico, onAplicar, onRestablecer, onOpciones,
}: {
  filtros: FiltrosAnalitica; rangoValido: boolean; seleccionado?: OpcionDiagnostico; error: string;
  onChange: (filtros: FiltrosAnalitica) => void; onDiagnostico: (opcion?: OpcionDiagnostico) => void;
  onAplicar: (evento: FormEvent) => void; onRestablecer: () => void; onOpciones: (opciones: OpcionesAnalitica) => void;
}) {
  const [avanzados, setAvanzados] = useState(false);
  const [reintento, setReintento] = useState(0);
  const [respuesta, setRespuesta] = useState<{ periodo: string; datos: OpcionesAnalitica | null }>();
  const { fechaInicio, fechaFin } = filtros;
  const periodo = `${fechaInicio}:${fechaFin}`;
  const opciones = respuesta?.periodo === periodo ? respuesta.datos : undefined;
  const activos = camposAvanzados.filter((campo) => Boolean(filtros[campo])).length;

  useEffect(() => {
    if (!rangoValido) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      reportesApi.getFiltrosAnalitica({ fechaInicio, fechaFin }, controller.signal)
        .then((datos) => {
          if (controller.signal.aborted) return;
          setRespuesta({ periodo, datos });
          onOpciones(datos);
        })
        .catch(() => { if (!controller.signal.aborted) setRespuesta({ periodo, datos: null }); });
    }, 150);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [fechaInicio, fechaFin, periodo, rangoValido, reintento, onOpciones]);

  const especialistas = new Map(opciones?.especialistas.filter((item) =>
    !filtros.especialidad || item.especialidad === filtros.especialidad).map(({ id, nombre }) => [id, nombre]));
  return (
    <Card padding="sm" className={superficie}>
      <form onSubmit={onAplicar} className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Filtros de análisis</h3>
          <fieldset aria-label="Sistema diagnóstico" className="inline-flex min-w-0 flex-wrap gap-1">
            {([['Todos', undefined], ['CIE-10', 'CIE10'], ['DSM-5', 'DSM5']] as const).map(([label, sistemaFiltro]) => (
              <button type="button" key={label} aria-pressed={filtros.sistemaFiltro === sistemaFiltro}
                className={`min-h-7 rounded-md px-3 py-1 text-xs font-medium focus-visible:ring-2 focus-visible:ring-primary-500 sm:min-w-[72px] ${filtros.sistemaFiltro === sistemaFiltro ? 'bg-primary-800 text-white' : `bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 ${secundario}`}`}
                onClick={() => {
                  const incompatible = sistemaFiltro && filtros.sistema && sistemaFiltro !== filtros.sistema;
                  onChange({ ...filtros, sistemaFiltro, ...(incompatible ? { sistema: undefined, codigo: undefined, variante: undefined } : {}) });
                }}>{label}</button>
            ))}
          </fieldset>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {(['fechaInicio', 'fechaFin'] as const).map((key) => (
            <label key={key} className="block min-w-0 space-y-1 text-sm font-medium">{key === 'fechaInicio' ? 'Desde' : 'Hasta'}
              <input className={campoAnalitica} type="date" required value={filtros[key]}
                aria-describedby={error ? 'diagnostico-rango-error' : undefined}
                onChange={(event) => onChange({ ...filtros, [key]: event.target.value })} />
            </label>
          ))}
          <Selector label="Especialidad" valor={filtros.especialidad} onChange={(especialidad) => {
            const compatible = !especialidad || opciones?.especialistas.some((item) =>
              item.id === filtros.especialistaId && item.especialidad === especialidad);
            onChange({ ...filtros, especialidad, especialistaId: compatible ? filtros.especialistaId : undefined });
          }}>
            <option value="">Todas las especialidades</option>
            {filtros.especialidad && !opciones?.especialidades.includes(filtros.especialidad) && <option>{filtros.especialidad}</option>}
            {opciones?.especialidades.map((nombre) => <option key={nombre}>{nombre}</option>)}
          </Selector>
          <Selector label="Especialista" valor={filtros.especialistaId} onChange={(especialistaId) => onChange({ ...filtros, especialistaId })}>
            <option value="">Todos los especialistas</option>
            {filtros.especialistaId && !especialistas.has(filtros.especialistaId) && (
              <option value={filtros.especialistaId}>Especialista seleccionado</option>
            )}
            {Array.from(especialistas).map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
          </Selector>
        </div>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end lg:grid-cols-[minmax(0,1fr)_auto_auto]">
          <DiagnosticoCombobox filtros={filtros} seleccionado={seleccionado} onChange={onDiagnostico} />
          <Button type="button" size="sm" variant="ghost" className="min-h-8 justify-self-start dark:text-slate-200"
            aria-expanded={avanzados} aria-controls={avanzados ? 'filtros-avanzados-diagnosticos' : undefined}
            onClick={() => setAvanzados(!avanzados)}>
            <SlidersHorizontal size={14} aria-hidden="true" /> Filtros avanzados{activos ? ` (${activos})` : ''}
            <ChevronDown size={13} className={avanzados ? 'rotate-180' : ''} aria-hidden="true" />
          </Button>
          <div className="flex flex-wrap gap-2 sm:col-span-2 sm:justify-end lg:col-span-1">
            <Button type="button" size="sm" variant="outline" className="min-h-8 dark:text-slate-200" onClick={onRestablecer}>Restablecer</Button>
            <Button type="submit" size="sm" className="min-h-8 bg-primary-800 text-white hover:bg-primary-900">Aplicar filtros</Button>
          </div>
        </div>
        {avanzados && (
          <div id="filtros-avanzados-diagnosticos" className="grid gap-3 border-t border-slate-200 pt-3 sm:grid-cols-2 xl:grid-cols-3 dark:border-slate-700">
            <Selector label="Estado del diagnóstico" valor={filtros.estado} onChange={(estado) => onChange({ ...filtros, estado: elegir(estado, ['DEFINITIVO', 'PRESUNTIVO'] as const) })}>
              <option value="">Todos los estados</option><option value="DEFINITIVO">Confirmado</option><option value="PRESUNTIVO">Presuntivo</option>
            </Selector>
            <Selector label="Firma de la historia clínica" valor={filtros.firma} onChange={(firma) => onChange({ ...filtros, firma: elegir(firma, ['FIRMADA', 'SIN_FIRMAR'] as const) })}>
              <option value="">Todas las historias</option><option value="FIRMADA">Firmadas</option><option value="SIN_FIRMAR">Sin firmar</option>
            </Selector>
            <Selector label="Género registrado" valor={filtros.genero} onChange={(genero) => onChange({ ...filtros, genero })}>
              <option value="">Todos</option>
              {filtros.genero && !opciones?.generos.includes(filtros.genero) && <option>{filtros.genero}</option>}
              {opciones?.generos.map((genero) => <option key={genero}>{genero}</option>)}
            </Selector>
            <Selector label="Grupo etario" valor={filtros.grupoEtario} onChange={(grupoEtario) => onChange({ ...filtros, grupoEtario })}>
              <option value="">Todos los grupos</option>
              {gruposEdad.map(({ id, nombre }) => <option key={id} value={id}>{nombre}{id === 'sin-dato' ? '' : ` (${id} años)`}</option>)}
            </Selector>
            <Selector label="Tipo de diagnóstico" valor={filtros.tipoDiagnostico} onChange={(valor) => onChange({ ...filtros, tipoDiagnostico: elegir(valor, ['PRINCIPAL', 'SECUNDARIO'] as const) })}>
              <option value="">Todos los tipos</option><option value="PRINCIPAL">Principal</option><option value="SECUNDARIO">Secundario</option>
            </Selector>
          </div>
        )}
        {error && <p id="diagnostico-rango-error" role="alert" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
        {rangoValido && opciones === undefined && <p role="status" className="sr-only">Cargando opciones del período…</p>}
        {opciones === null && (
          <p role="alert" className="text-sm">No se cargaron las opciones.{' '}
            <button type="button" className="underline" onClick={() => { setRespuesta(undefined); setReintento((valor) => valor + 1); }}>Reintentar</button>
          </p>
        )}
      </form>
    </Card>
  );
}
