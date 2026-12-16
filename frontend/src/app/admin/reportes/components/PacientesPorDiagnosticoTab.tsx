'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ChevronDown, Download, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { reportesApi } from '@/lib/api/reportes.api';
import { isValidDate } from '@/lib/utils';
import type {
  AnaliticaDiagnosticos, DimensionDemografica, FilaDiagnostico, FiltrosAnalitica, OpcionesAnalitica, PestañaDiagnostica,
} from '@/types/diagnosticos-analitica';
import { edadLabel, estadoDiagnosticoLabel, fechaDia, firmaLabel, generoLabel, numero, secundario, sistemaLabel, superficie } from './analitica.utils';
import { DemografiaDiagnosticos } from './DemografiaDiagnosticos';
import { DetalleDiagnosticoDrawer } from './DetalleDiagnosticoDrawer';
import { FiltrosPacientesDiagnostico } from './FiltrosPacientesDiagnostico';
import { GraficosResumen } from './GraficosAnaliticaDiagnosticos';
import { KpisDiagnosticos } from './KpisDiagnosticos';
import { PanelDiagnosticos } from './PanelDiagnosticos';
import { TablaAgrupadaDiagnosticos, TablaRegistrosDiagnosticos } from './TablasAnaliticaDiagnosticos';

const tabs: Array<{ id: PestañaDiagnostica; nombre: string }> = [
  { id: 'resumen', nombre: 'Resumen' }, { id: 'demografia', nombre: 'Demografía' }, { id: 'registros', nombre: 'Registros' },
];

function mesActual(): FiltrosAnalitica {
  const hoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guayaquil' }).format(new Date());
  return { fechaInicio: `${hoy.slice(0, 7)}-01`, fechaFin: hoy };
}

function validarRango({ fechaInicio, fechaFin }: FiltrosAnalitica) {
  if (!isValidDate(fechaInicio) || !isValidDate(fechaFin)) return 'Seleccione fechas válidas.';
  return fechaInicio > fechaFin ? 'La fecha Hasta debe ser igual o posterior a Desde.' : '';
}

/** Ids del panel (JSON de [sistema, código, variante]) ⇄ filtro `diagnosticos` que entiende el backend. */
const idsDe = (diagnosticos?: string): string[] => diagnosticos ? (JSON.parse(diagnosticos) as unknown[]).map((id) => JSON.stringify(id)) : [];
const codificar = (ids: string[]) => ids.length ? JSON.stringify(ids.map((id) => JSON.parse(id))) : undefined;
const delSistema = (ids: string[], sistema?: string) => ids.filter((id) => !sistema || JSON.parse(id)[0] === sistema);

export function PacientesPorDiagnosticoTab({ onVolverReportes }: { onVolverReportes?: () => void }) {
  const [filtros, setFiltros] = useState(mesActual);
  const [aplicados, setAplicados] = useState(filtros);
  const [marcados, setMarcados] = useState<string[]>([]);
  const [opcionesPanel, setOpcionesPanel] = useState<FilaDiagnostico[]>();
  const [opciones, setOpciones] = useState<OpcionesAnalitica>();
  const [respuesta, setRespuesta] = useState<{ filtros: FiltrosAnalitica; datos: AnaliticaDiagnosticos | null }>();
  const [tab, setTab] = useState<PestañaDiagnostica>('resumen');
  const [dimension, setDimension] = useState<DimensionDemografica>('edad');
  const [reinicioFormulario, setReinicioFormulario] = useState(0);
  const [error, setError] = useState('');
  const [buscarTabla, setBuscarTabla] = useState('');
  const [detalle, setDetalle] = useState<FilaDiagnostico>();
  const [exportando, setExportando] = useState(false);
  const [errorExportacion, setErrorExportacion] = useState(false);
  const temporizador = useRef<number | undefined>(undefined);
  const datos = respuesta?.filtros === aplicados ? respuesta.datos : undefined;
  const pendientes = Object.keys({ ...filtros, ...aplicados }).some((campo) =>
    filtros[campo as keyof FiltrosAnalitica] !== aplicados[campo as keyof FiltrosAnalitica]);

  useEffect(() => {
    const controller = new AbortController();
    reportesApi.getAnaliticaDiagnosticos(aplicados, controller.signal)
      .then((datos) => {
        if (controller.signal.aborted) return;
        setRespuesta({ filtros: aplicados, datos });
        setOpcionesPanel(datos.opciones);
      })
      .catch(() => { if (!controller.signal.aborted) setRespuesta({ filtros: aplicados, datos: null }); });
    return () => controller.abort();
  }, [aplicados]);

  useEffect(() => () => window.clearTimeout(temporizador.current), []);

  function cambiarBorrador(nuevos: FiltrosAnalitica) {
    const cambioFechas = nuevos.fechaInicio !== filtros.fechaInicio || nuevos.fechaFin !== filtros.fechaFin;
    setFiltros(cambioFechas ? { ...nuevos, agrupacion: undefined } : nuevos);
    setError('');
  }

  function aplicar(nuevos: FiltrosAnalitica) {
    window.clearTimeout(temporizador.current);
    setFiltros(nuevos);
    setAplicados({ ...nuevos });
    setMarcados(idsDe(nuevos.diagnosticos));
    setDetalle(undefined);
    setError('');
    setErrorExportacion(false);
  }

  /** Las casillas del panel se aplican solas; la espera breve permite marcar varias seguidas con una sola consulta. */
  function cambiarSeleccion(ids: string[]) {
    setMarcados(ids);
    window.clearTimeout(temporizador.current);
    temporizador.current = window.setTimeout(() => {
      const diagnosticos = codificar(ids);
      setAplicados((actual) => ({ ...actual, diagnosticos }));
      setFiltros((actual) => ({ ...actual, diagnosticos }));
      setDetalle(undefined);
    }, 350);
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    const mensaje = validarRango(filtros);
    if (mensaje) { setError(mensaje); return; }
    aplicar({ ...filtros, diagnosticos: codificar(marcados) });
  }

  function restablecer() {
    setBuscarTabla('');
    setReinicioFormulario((valor) => valor + 1);
    aplicar(mesActual());
  }

  /** Los botones de sistema se aplican al pulsarlos, sin tocar el resto de cambios pendientes del formulario. */
  function aplicarSistema(sistemaFiltro?: 'CIE10' | 'DSM5') {
    window.clearTimeout(temporizador.current);
    const diagnosticos = codificar(delSistema(marcados, sistemaFiltro));
    setMarcados(idsDe(diagnosticos));
    setFiltros((actual) => ({ ...actual, sistemaFiltro, diagnosticos }));
    setAplicados({ ...aplicados, sistemaFiltro, diagnosticos });
    setDetalle(undefined);
    setErrorExportacion(false);
  }

  function aplicarDesdeGrafico(actualizacion: Partial<FiltrosAnalitica>) {
    const nuevaEspecialidad = actualizacion.especialidad;
    const especialistaIncompatible = nuevaEspecialidad && aplicados.especialistaId && !opciones?.especialistas.some((persona) =>
      persona.id === aplicados.especialistaId && persona.especialidad === nuevaEspecialidad);
    aplicar({
      ...aplicados, ...actualizacion,
      ...(actualizacion.sistemaFiltro ? { diagnosticos: codificar(delSistema(marcados, actualizacion.sistemaFiltro)) } : {}),
      ...(especialistaIncompatible ? { especialistaId: undefined } : {}),
    });
  }

  async function exportar(formato: 'pdf' | 'csv') {
    if (!datos || exportando) return;
    setExportando(true);
    setErrorExportacion(false);
    try {
      await reportesApi.exportarAnalitica(aplicados, formato, tab, tab === 'resumen' ? buscarTabla : '',
        tab === 'demografia' ? dimension : undefined);
    } catch {
      setErrorExportacion(true);
    } finally {
      setExportando(false);
    }
  }

  function navegar(event: KeyboardEvent<HTMLButtonElement>, indice: number) {
    const destino = event.key === 'ArrowRight' ? (indice + 1) % tabs.length
      : event.key === 'ArrowLeft' ? (indice - 1 + tabs.length) % tabs.length
      : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1;
    if (destino < 0) return;
    event.preventDefault();
    setTab(tabs[destino].id);
    document.getElementById(`diagnostico-tab-${tabs[destino].id}`)?.focus();
  }

  /** «Ver todos sus registros» del detalle: deja marcado solo ese diagnóstico y abre Registros. */
  function verRegistros(fila: FilaDiagnostico) {
    aplicar({ ...aplicados, diagnosticos: codificar([fila.id]) });
    setTab('registros');
    requestAnimationFrame(() => document.getElementById('diagnostico-tab-registros')?.focus());
  }

  const chips: Array<{ label: string; quitar: Partial<FiltrosAnalitica> }> = [];
  if (aplicados.sistemaFiltro) chips.push({ label: sistemaLabel(aplicados.sistemaFiltro), quitar: { sistemaFiltro: undefined } });
  if (aplicados.especialidad) chips.push({ label: aplicados.especialidad, quitar: { especialidad: undefined } });
  if (aplicados.especialistaId) chips.push({
    label: opciones?.especialistas.find((persona) => persona.id === aplicados.especialistaId)?.nombre ?? 'Especialista seleccionado',
    quitar: { especialistaId: undefined },
  });
  const elegidos = idsDe(aplicados.diagnosticos).length;
  if (elegidos) chips.push({
    label: `${numero.format(elegidos)} ${elegidos === 1 ? 'diagnóstico elegido' : 'diagnósticos elegidos'}`, quitar: { diagnosticos: undefined },
  });
  if (aplicados.estado) chips.push({ label: estadoDiagnosticoLabel(aplicados.estado), quitar: { estado: undefined } });
  if (aplicados.firma) chips.push({ label: `HC ${firmaLabel(aplicados.firma).toLowerCase()}`, quitar: { firma: undefined } });
  if (aplicados.genero) chips.push({ label: `Género: ${generoLabel(aplicados.genero).toLocaleLowerCase('es-EC')}`, quitar: { genero: undefined } });
  if (aplicados.grupoEtario) chips.push({ label: `Edad: ${edadLabel(aplicados.grupoEtario)}`, quitar: { grupoEtario: undefined } });
  if (aplicados.tipoDiagnostico) chips.push({ label: aplicados.tipoDiagnostico === 'PRINCIPAL' ? 'Diagnóstico principal' : 'Diagnóstico secundario', quitar: { tipoDiagnostico: undefined } });
  const filtrosClave = JSON.stringify(aplicados);

  return (
    <section aria-labelledby="reporte-diagnosticos-titulo" className="min-w-0 space-y-3 rounded-xl bg-neutral-50 p-2 text-neutral-800 sm:p-4 dark:bg-neutral-950 dark:text-neutral-100">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <nav aria-label="Ruta del reporte" className={`mb-1 flex items-center gap-1.5 text-xs ${secundario}`}>
            {onVolverReportes ? <button type="button" onClick={onVolverReportes}
              className="rounded hover:underline focus-visible:ring-2 focus-visible:ring-primary-500">Reportes</button> : <span>Reportes</span>}
            <span aria-hidden="true">/</span><span aria-current="page">Diagnósticos</span>
          </nav>
          <h2 id="reporte-diagnosticos-titulo" className="text-2xl font-semibold tracking-tight sm:text-[28px]">Reporte de diagnósticos</h2>
          <p className={`mt-0.5 text-sm ${secundario}`}>Qué se diagnostica, a quién y por quién en el período elegido.</p>
        </div>
        {datos && (
          <details className="relative">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md bg-primary-800 px-3 py-2 text-sm font-medium text-white hover:bg-primary-900 focus-visible:ring-2 focus-visible:ring-primary-500 [&::-webkit-details-marker]:hidden">
              <Download size={17} aria-hidden="true" /> {exportando ? 'Exportando…' : 'Exportar'} <ChevronDown size={14} aria-hidden="true" />
            </summary>
            <div className={`absolute right-0 z-20 mt-1 min-w-40 rounded-lg border p-1 shadow-sm ${superficie}`}>
              {(['csv', 'pdf'] as const).map((formato) => (
                <button key={formato} disabled={exportando} type="button"
                  onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); void exportar(formato); }}
                  className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-primary-50 focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:bg-neutral-800">
                  Exportar a {formato.toUpperCase()}
                </button>
              ))}
            </div>
          </details>
        )}
        {errorExportacion && <p role="alert" className="w-full text-sm text-danger-700 dark:text-danger-300">No se pudo exportar el reporte. Vuelva a intentarlo.</p>}
      </header>
      <FiltrosPacientesDiagnostico key={reinicioFormulario} filtros={filtros} rangoValido={!validarRango(filtros)} error={error}
        onChange={cambiarBorrador} onSistema={aplicarSistema} onAplicar={enviar} onRestablecer={restablecer} onOpciones={setOpciones} />
      {(chips.length > 0 || pendientes) && <div aria-label="Filtros aplicados" className={`flex flex-wrap items-center gap-2 px-0.5 text-xs ${secundario}`}>
        {chips.length > 0 && <ul className="flex flex-wrap gap-2">
          {chips.map(({ label, quitar }) => <li key={Object.keys(quitar)[0]} className="min-w-0">
            <button type="button" aria-label={`Quitar filtro: ${label}`} onClick={() => aplicar({ ...aplicados, ...quitar })}
              className="inline-flex max-w-full items-center gap-1 rounded-md border border-primary-200 px-2 py-1 text-left text-xs text-primary-900 hover:bg-primary-50 focus-visible:ring-2 focus-visible:ring-primary-500 dark:border-neutral-600 dark:text-primary-200 dark:hover:bg-neutral-800">
              <span className="min-w-0 wrap-break-word">{label}</span><X className="shrink-0" size={14} aria-hidden="true" />
            </button>
          </li>)}
        </ul>}
        {pendientes && <p role="status">Hay cambios sin aplicar: la vista muestra {fechaDia(aplicados.fechaInicio)} – {fechaDia(aplicados.fechaFin)}.</p>}
      </div>}
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_15rem] lg:items-start">
      <PanelDiagnosticos opciones={opcionesPanel ?? []} seleccion={marcados} onChange={cambiarSeleccion} cargando={opcionesPanel === undefined} />
      <div className="min-w-0 space-y-3 lg:order-1">
      <div role="tablist" aria-label="Vistas del reporte de diagnósticos" className="flex gap-2 overflow-x-auto border-b border-neutral-200 dark:border-neutral-700 sm:gap-5">
        {tabs.map(({ id, nombre }, index) => <button key={id} id={`diagnostico-tab-${id}`} role="tab" type="button"
          aria-selected={tab === id} aria-controls="diagnostico-vista" tabIndex={tab === id ? 0 : -1}
          onClick={() => setTab(id)} onKeyDown={(event) => navegar(event, index)}
          className={`shrink-0 whitespace-nowrap border-b-[3px] px-2 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500 sm:px-1.5 ${tab === id ? 'border-primary-600 text-primary-800 dark:border-primary-400 dark:text-primary-200' : `border-transparent ${secundario}`}`}>
          {nombre}
        </button>)}
      </div>
      <div role="tabpanel" id="diagnostico-vista" aria-labelledby={`diagnostico-tab-${tab}`} aria-busy={datos === undefined} className="min-w-0 space-y-3">
        {datos === undefined && <CargaDiagnosticos />}
        {datos === null && <Card className={superficie}><p role="alert" className="mb-3">No se pudo cargar el reporte de diagnósticos.</p>
          <Button type="button" onClick={() => setAplicados({ ...aplicados })}>Reintentar</Button></Card>}
        {datos && <>
          <KpisDiagnosticos data={datos} onFiltrar={pendientes ? undefined : aplicarDesdeGrafico} />
          {!datos.total.registros && <div className="flex flex-wrap items-center gap-2"><p role="status" className={`text-sm ${secundario}`}>No existen diagnósticos para los filtros seleccionados.</p>
            <Button type="button" variant="ghost" size="sm" onClick={restablecer}>Restablecer filtros</Button></div>}
          {tab === 'resumen' && <>
            <GraficosResumen data={datos} onDetalle={setDetalle}
              onFiltrar={pendientes ? undefined : aplicarDesdeGrafico}
              onAgrupar={(agrupacion) => {
                setAplicados({ ...aplicados, agrupacion });
                setFiltros((actual) => ({ ...actual, agrupacion }));
              }} />
            <TablaAgrupadaDiagnosticos key={filtrosClave} data={datos} buscar={buscarTabla} onBuscar={setBuscarTabla} onDetalle={setDetalle} />
          </>}
          {tab === 'demografia' && <DemografiaDiagnosticos key={filtrosClave} data={datos} referencia={aplicados.fechaFin}
            dimension={dimension} onDimension={setDimension} />}
          {tab === 'registros' && <TablaRegistrosDiagnosticos key={filtrosClave} filtros={aplicados} />}
        </>}
        <details className={`rounded-lg border px-4 py-2 text-xs ${superficie} ${secundario}`}>
          <summary className="cursor-pointer font-medium">¿Cómo se calculan estas cifras?</summary>
          <p className="mt-1">Se cuentan diagnósticos activos por fecha de registro (hora de Ecuador). Un paciente puede tener varios diagnósticos, por eso los porcentajes pueden sumar más del 100 %. La edad se calcula al cierre del período. Son registros del instituto, no prevalencia poblacional.</p>
        </details>
      </div>
      </div>
      </div>
      {detalle && <DetalleDiagnosticoDrawer fila={detalle} filtros={aplicados} onClose={() => setDetalle(undefined)}
        onRegistros={() => verRegistros(detalle)} />}
    </section>
  );
}

function CargaDiagnosticos() {
  return <div role="status" aria-label="Cargando reporte de diagnósticos" className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((id) => <Skeleton key={id} className="h-24 motion-reduce:animate-none dark:bg-neutral-800" />)}</div>
    <div className="grid gap-4 xl:grid-cols-3"><Skeleton className="h-72 xl:col-span-2 motion-reduce:animate-none dark:bg-neutral-800" />
      <Skeleton className="h-72 motion-reduce:animate-none dark:bg-neutral-800" /></div>
    <Skeleton className="h-52 motion-reduce:animate-none dark:bg-neutral-800" />
  </div>;
}
