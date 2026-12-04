'use client';

import { useEffect, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ChevronDown, CircleCheck, ClipboardList, Clock, Download, Users, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { reportesApi } from '@/lib/api/reportes.api';
import { isValidDate } from '@/lib/utils';
import type {
  AnaliticaDiagnosticos, DimensionDemografica, FilaDiagnostico, FiltrosAnalitica, OpcionDiagnostico, OpcionesAnalitica,
  PestañaDiagnostica, RegistroAnalitica,
} from '@/types/diagnosticos-analitica';
import { edadLabel, estadoDiagnosticoLabel, etiquetaDiagnostico, fechaDia, firmaLabel, numero, porCiento, secundario, sistemaLabel, superficie } from './analitica.utils';
import { DemografiaDiagnosticos } from './DemografiaDiagnosticos';
import { DetalleDiagnosticoDrawer, DetalleRegistroDrawer } from './DetalleDiagnosticoDrawer';
import { FiltrosPacientesDiagnostico } from './FiltrosPacientesDiagnostico';
import { GraficosClinicos, GraficosPrincipales } from './GraficosAnaliticaDiagnosticos';
import { TablaAgrupadaDiagnosticos, TablaRegistrosDiagnosticos } from './TablasAnaliticaDiagnosticos';

const tabs: Array<{ id: PestañaDiagnostica; nombre: string }> = [
  { id: 'resumen', nombre: 'Resumen general' }, { id: 'clinico', nombre: 'Análisis clínico' },
  { id: 'demografia', nombre: 'Demografía' }, { id: 'registros', nombre: 'Registros' },
];
const sinDiagnostico = { codigo: undefined, sistema: undefined, variante: undefined };

function mesActual(): FiltrosAnalitica {
  const hoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guayaquil' }).format(new Date());
  return { fechaInicio: `${hoy.slice(0, 7)}-01`, fechaFin: hoy };
}

function validarRango({ fechaInicio, fechaFin }: FiltrosAnalitica) {
  if (!isValidDate(fechaInicio) || !isValidDate(fechaFin)) return 'Selecciona fechas válidas.';
  return fechaInicio > fechaFin ? 'La fecha Hasta debe ser igual o posterior a Desde.' : '';
}

function ajusteDiagnostico(opcion?: OpcionDiagnostico) {
  return opcion ? { codigo: opcion.codigo, sistema: opcion.sistema, variante: opcion.variante } : sinDiagnostico;
}

export function PacientesPorDiagnosticoTab({ onVolverReportes }: { onVolverReportes?: () => void }) {
  const [filtros, setFiltros] = useState(mesActual);
  const [aplicados, setAplicados] = useState(filtros);
  const [seleccionado, setSeleccionado] = useState<OpcionDiagnostico>();
  const [seleccionAplicada, setSeleccionAplicada] = useState<OpcionDiagnostico>();
  const [opciones, setOpciones] = useState<OpcionesAnalitica>();
  const [respuesta, setRespuesta] = useState<{ filtros: FiltrosAnalitica; datos: AnaliticaDiagnosticos | null }>();
  const [tab, setTab] = useState<PestañaDiagnostica>('resumen');
  const [dimension, setDimension] = useState<DimensionDemografica>('edad');
  const [reinicioFormulario, setReinicioFormulario] = useState(0);
  const [error, setError] = useState('');
  const [buscarTabla, setBuscarTabla] = useState('');
  const [detalle, setDetalle] = useState<FilaDiagnostico>();
  const [registro, setRegistro] = useState<RegistroAnalitica>();
  const [exportando, setExportando] = useState(false);
  const [errorExportacion, setErrorExportacion] = useState(false);
  const datos = respuesta?.filtros === aplicados ? respuesta.datos : undefined;
  const pendientes = Object.keys({ ...filtros, ...aplicados }).some((campo) =>
    filtros[campo as keyof FiltrosAnalitica] !== aplicados[campo as keyof FiltrosAnalitica]);

  useEffect(() => {
    const controller = new AbortController();
    reportesApi.getAnaliticaDiagnosticos(aplicados, controller.signal)
      .then((datos) => { if (!controller.signal.aborted) setRespuesta({ filtros: aplicados, datos }); })
      .catch(() => { if (!controller.signal.aborted) setRespuesta({ filtros: aplicados, datos: null }); });
    return () => controller.abort();
  }, [aplicados]);

  function cambiarBorrador(nuevos: FiltrosAnalitica) {
    const cambioFechas = nuevos.fechaInicio !== filtros.fechaInicio || nuevos.fechaFin !== filtros.fechaFin;
    setFiltros(cambioFechas ? { ...nuevos, agrupacion: undefined } : nuevos);
    if (!nuevos.codigo) setSeleccionado(undefined);
    setError('');
  }

  function aplicar(nuevos: FiltrosAnalitica, opcion?: OpcionDiagnostico) {
    setFiltros(nuevos);
    setAplicados({ ...nuevos });
    setSeleccionado(opcion);
    setSeleccionAplicada(opcion);
    setDetalle(undefined);
    setRegistro(undefined);
    setError('');
    setErrorExportacion(false);
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    const mensaje = validarRango(filtros);
    if (mensaje) { setError(mensaje); return; }
    aplicar(filtros, seleccionado);
  }

  function restablecer() {
    setBuscarTabla('');
    setReinicioFormulario((valor) => valor + 1);
    aplicar(mesActual());
  }

  function aplicarDesdeGrafico(actualizacion: Partial<FiltrosAnalitica>) {
    const incompatible = actualizacion.sistemaFiltro && actualizacion.sistemaFiltro !== aplicados.sistema;
    const nuevaEspecialidad = actualizacion.especialidad;
    const especialistaIncompatible = nuevaEspecialidad && aplicados.especialistaId && !opciones?.especialistas.some((persona) =>
      persona.id === aplicados.especialistaId && persona.especialidad === nuevaEspecialidad);
    aplicar({
      ...aplicados, ...actualizacion,
      ...(incompatible ? sinDiagnostico : {}),
      ...(especialistaIncompatible ? { especialistaId: undefined } : {}),
    }, incompatible ? undefined : seleccionAplicada);
  }

  async function exportar(formato: 'pdf' | 'csv') {
    if (!datos || exportando) return;
    setExportando(true);
    setErrorExportacion(false);
    try {
      await reportesApi.exportarAnalitica(aplicados, formato, tab, tab === 'resumen' || tab === 'clinico' ? buscarTabla : '',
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

  function abrirVistaDiagnostico(fila: FilaDiagnostico, vista: PestañaDiagnostica) {
    aplicar({ ...aplicados, ...ajusteDiagnostico(fila) }, fila);
    setTab(vista);
    requestAnimationFrame(() => document.getElementById(`diagnostico-tab-${vista}`)?.focus());
  }

  const chips: Array<{ label: string; quitar: Partial<FiltrosAnalitica>; esDiagnostico?: boolean }> = [];
  if (aplicados.sistemaFiltro) chips.push({ label: sistemaLabel(aplicados.sistemaFiltro), quitar: { sistemaFiltro: undefined } });
  if (aplicados.especialidad) chips.push({ label: aplicados.especialidad, quitar: { especialidad: undefined } });
  if (aplicados.especialistaId) chips.push({
    label: opciones?.especialistas.find((persona) => persona.id === aplicados.especialistaId)?.nombre ?? 'Especialista seleccionado',
    quitar: { especialistaId: undefined },
  });
  if (aplicados.codigo) chips.push({
    label: seleccionAplicada ? etiquetaDiagnostico(seleccionAplicada) : `${sistemaLabel(aplicados.sistema ?? '')} · ${aplicados.codigo}`,
    quitar: sinDiagnostico, esDiagnostico: true,
  });
  if (aplicados.estado) chips.push({ label: estadoDiagnosticoLabel(aplicados.estado), quitar: { estado: undefined } });
  if (aplicados.firma) chips.push({ label: `HC ${firmaLabel(aplicados.firma).toLowerCase()}`, quitar: { firma: undefined } });
  if (aplicados.genero) chips.push({ label: `Género: ${aplicados.genero}`, quitar: { genero: undefined } });
  if (aplicados.grupoEtario) chips.push({ label: edadLabel(aplicados.grupoEtario), quitar: { grupoEtario: undefined } });
  if (aplicados.tipoDiagnostico) chips.push({ label: aplicados.tipoDiagnostico === 'PRINCIPAL' ? 'Principal' : 'Secundario', quitar: { tipoDiagnostico: undefined } });
  const filtrosClave = JSON.stringify(aplicados);

  return (
    <section aria-labelledby="reporte-diagnosticos-titulo" className="min-w-0 space-y-3 rounded-xl bg-slate-50 p-2 text-slate-800 sm:p-4 dark:bg-slate-950 dark:text-slate-100">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <nav aria-label="Ruta del reporte" className={`mb-1 flex items-center gap-1.5 text-xs ${secundario}`}>
            {onVolverReportes ? <button type="button" onClick={onVolverReportes}
              className="rounded hover:underline focus-visible:ring-2 focus-visible:ring-primary-500">Reportes</button> : <span>Reportes</span>}
            <span aria-hidden="true">/</span><span aria-current="page">Diagnósticos</span>
          </nav>
          <h2 id="reporte-diagnosticos-titulo" className="text-2xl font-semibold tracking-tight sm:text-[28px]">Reporte de diagnósticos</h2>
          <p className={`mt-0.5 text-sm ${secundario}`}>Análisis clínico de los diagnósticos registrados en el instituto.</p>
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
                  className="block w-full rounded px-3 py-2 text-left text-sm hover:bg-primary-50 focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:bg-slate-800">
                  Exportar a {formato.toUpperCase()}
                </button>
              ))}
            </div>
          </details>
        )}
        {errorExportacion && <p role="alert" className="w-full text-sm text-red-700 dark:text-red-300">No se pudo exportar el reporte. Vuelve a intentarlo.</p>}
      </header>
      <div role="tablist" aria-label="Vistas del reporte de diagnósticos" className="flex gap-2 overflow-x-auto border-b border-slate-200 dark:border-slate-700 sm:gap-5">
        {tabs.map(({ id, nombre }, index) => <button key={id} id={`diagnostico-tab-${id}`} role="tab" type="button"
          aria-selected={tab === id} aria-controls="diagnostico-vista" tabIndex={tab === id ? 0 : -1}
          onClick={() => setTab(id)} onKeyDown={(event) => navegar(event, index)}
          className={`shrink-0 whitespace-nowrap border-b-[3px] px-2 py-2 text-sm font-medium focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-500 sm:px-1.5 ${tab === id ? 'border-primary-600 text-primary-800 dark:border-primary-400 dark:text-primary-200' : `border-transparent ${secundario}`}`}>
          {nombre}
        </button>)}
      </div>
      <FiltrosPacientesDiagnostico key={reinicioFormulario} filtros={filtros} rangoValido={!validarRango(filtros)} seleccionado={seleccionado} error={error}
        onChange={cambiarBorrador} onDiagnostico={(opcion) => { setSeleccionado(opcion); setFiltros({ ...filtros, ...ajusteDiagnostico(opcion) }); }}
        onAplicar={enviar} onRestablecer={restablecer} onOpciones={setOpciones} />
      <div aria-label="Filtros aplicados" className={`space-y-1.5 px-0.5 py-0.5 text-xs ${secundario}`}>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span><strong>Período:</strong> {fechaDia(aplicados.fechaInicio)} – {fechaDia(aplicados.fechaFin)}</span>
          {datos && <span><span aria-hidden="true" className="mr-2">·</span><strong>Base general:</strong> {numero.format(datos.basePacientes)} pacientes únicos</span>}
          {datos && aplicados.codigo && <span><strong>Diagnóstico:</strong> {numero.format(datos.total.pacientes)} pacientes · {porCiento(datos.total.pacientes, datos.basePacientes)}</span>}
          {datos && <time dateTime={datos.generadoEn} className={`text-xs ${secundario}`}>
            Actualizado: {new Date(datos.generadoEn).toLocaleString('es-EC', { timeZone: 'America/Guayaquil' })}
          </time>}
        </div>
        {chips.length > 0 && <ul className="flex flex-wrap gap-2">
          {chips.map(({ label, quitar, esDiagnostico }) => <li key={Object.keys(quitar)[0]} className="min-w-0">
            <button type="button" aria-label={`Quitar filtro: ${label}`} onClick={() => aplicar({ ...aplicados, ...quitar }, esDiagnostico ? undefined : seleccionAplicada)}
              className="inline-flex max-w-full items-center gap-1 rounded-md border border-primary-200 px-2 py-1 text-left text-xs text-primary-900 hover:bg-primary-50 focus-visible:ring-2 focus-visible:ring-primary-500 dark:border-slate-600 dark:text-primary-200 dark:hover:bg-slate-800">
              <span className="min-w-0 break-words">{label}</span><X className="shrink-0" size={14} aria-hidden="true" />
            </button>
          </li>)}
        </ul>}
        {pendientes && <p role="status" className={`text-xs ${secundario}`}>Hay cambios sin aplicar. La vista corresponde a los filtros indicados arriba.</p>}
      </div>
      <div role="tabpanel" id="diagnostico-vista" aria-labelledby={`diagnostico-tab-${tab}`} aria-busy={datos === undefined} className="min-w-0 space-y-3">
        {datos === undefined && <CargaDiagnosticos />}
        {datos === null && <Card className={superficie}><p role="alert" className="mb-3">No se pudo cargar el reporte de diagnósticos.</p>
          <Button type="button" onClick={() => setAplicados({ ...aplicados })}>Reintentar</Button></Card>}
        {datos && <>
          <Kpis data={datos} />
          {!datos.total.registros && <div className="flex flex-wrap items-center gap-2"><p role="status" className={`text-sm ${secundario}`}>No existen diagnósticos para los filtros seleccionados.</p>
            <Button type="button" variant="ghost" size="sm" onClick={restablecer}>Restablecer filtros</Button></div>}
          {(tab === 'resumen' || tab === 'clinico') && <>
            <GraficosPrincipales data={datos} onDetalle={setDetalle}
              onFiltrar={pendientes ? undefined : aplicarDesdeGrafico}
              onAgrupar={(agrupacion) => {
                setAplicados({ ...aplicados, agrupacion });
                setFiltros((actual) => ({ ...actual, agrupacion }));
              }} />
            {tab === 'clinico' && <GraficosClinicos data={datos} onDetalle={setDetalle} />}
            <TablaAgrupadaDiagnosticos key={filtrosClave} data={datos} buscar={buscarTabla} onBuscar={setBuscarTabla}
              onDetalle={setDetalle} clinico={tab === 'clinico'} />
          </>}
          {tab === 'demografia' && <DemografiaDiagnosticos key={filtrosClave} data={datos} referencia={aplicados.fechaFin}
            dimension={dimension} onDimension={setDimension} />}
          {tab === 'registros' && <TablaRegistrosDiagnosticos key={filtrosClave} filtros={aplicados} onDetalle={setRegistro} />}
        </>}
        <aside className={`rounded-lg border px-4 py-3 text-sm ${superficie} ${secundario}`}>
          <h3 className="mb-1 font-semibold">Cómo se leen estas cifras</h3>
          <p>Se cuentan diagnósticos activos por fecha de registro, en horario de Ecuador. Los pacientes únicos se cuentan una vez por grupo. La base aplica los filtros generales antes de limitar por código. Un paciente puede presentar más de un diagnóstico; por eso los porcentajes por diagnóstico pueden sumar más del 100 %.</p>
          <p className="mt-1">La edad se calcula al cierre del período y el género es el valor registrado en la ficha del paciente. El reporte describe registros del instituto; no mide incidencia ni prevalencia poblacional.</p>
        </aside>
      </div>
      {detalle && <DetalleDiagnosticoDrawer fila={detalle} filtros={aplicados} onClose={() => setDetalle(undefined)}
        onRegistros={() => abrirVistaDiagnostico(detalle, 'registros')} onAnalizar={() => abrirVistaDiagnostico(detalle, 'clinico')} />}
      {registro && <DetalleRegistroDrawer registro={registro} onClose={() => setRegistro(undefined)} />}
    </section>
  );
}

function Kpis({ data }: { data: AnaliticaDiagnosticos }) {
  const { total } = data;
  const kpis = [
    { label: 'Pacientes únicos', valor: total.pacientes, detalle: 'Pacientes diagnosticados', Icono: Users, color: 'bg-primary-50 text-primary-800 dark:bg-slate-800 dark:text-primary-200' },
    { label: 'Diagnósticos registrados', valor: total.registros, detalle: 'Total de registros clínicos', Icono: ClipboardList, color: 'bg-indigo-50 text-indigo-700 dark:bg-slate-800 dark:text-indigo-200' },
    { label: 'Confirmados', valor: total.confirmados, detalle: `${porCiento(total.confirmados, total.registros)} de los registros`, Icono: CircleCheck, color: 'bg-green-50 text-green-700 dark:bg-slate-800 dark:text-green-300' },
    { label: 'Presuntivos', valor: total.presuntivos, detalle: `${porCiento(total.presuntivos, total.registros)} de los registros`, Icono: Clock, color: 'bg-amber-50 text-amber-800 dark:bg-slate-800 dark:text-amber-300' },
  ];
  return <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
    {kpis.map(({ label, valor, detalle, Icono, color }) => <Card key={label} padding="sm" className={superficie}>
      <div className="flex items-start justify-between gap-1.5">
        <h3 className={`pt-0.5 text-xs font-medium sm:text-[13px] ${secundario}`}>{label}</h3>
        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-md ${color}`}><Icono size={15} aria-hidden="true" /></span>
      </div>
      <p className="mt-0.5 text-3xl font-bold leading-tight tracking-tight tabular-nums">{numero.format(valor)}</p>
      <p className={`mt-1 text-xs ${secundario}`}>{detalle}</p>
    </Card>)}
  </div>;
}

function CargaDiagnosticos() {
  return <div role="status" aria-label="Cargando reporte de diagnósticos" className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((id) => <Skeleton key={id} className="h-24 motion-reduce:animate-none dark:bg-slate-800" />)}</div>
    <div className="grid gap-4 xl:grid-cols-3"><Skeleton className="h-72 xl:col-span-2 motion-reduce:animate-none dark:bg-slate-800" />
      <Skeleton className="h-72 motion-reduce:animate-none dark:bg-slate-800" /></div>
    <Skeleton className="h-52 motion-reduce:animate-none dark:bg-slate-800" />
  </div>;
}
