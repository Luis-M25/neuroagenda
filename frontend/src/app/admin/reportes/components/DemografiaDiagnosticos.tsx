import { useEffect, useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { reportesApi } from '@/lib/api/reportes.api';
import type {
  AlcanceDemografia, AnaliticaDiagnosticos, DemografiaSeleccion, DimensionDemografica, FilaDiagnostico, FiltrosAnalitica,
} from '@/types/diagnosticos-analitica';
import { TarjetaGrafico, VacioGrafico } from './GraficosAnaliticaDiagnosticos';
import { BotonesSistema, SelectorDiagnosticos } from './SelectorDiagnosticos';
import {
  campoAnalitica, edadLabel, fechaDia, generoLabel, gruposEdad, numero, porCiento, proporcion, secundario, sistemaLabel, superficie,
} from './analitica.utils';
import { ReportPagination } from './ReportPagination';

/** Sistema que imponen los filtros generales (botón o diagnóstico elegido arriba). */
const sistemaFijo = (filtros: FiltrosAnalitica) => filtros.sistemaFiltro ?? filtros.sistema;

/** Filtros que usan la consulta y la exportación de la pestaña de demografía. */
export function filtrosDemografia(filtros: FiltrosAnalitica, alcance: AlcanceDemografia): FiltrosAnalitica {
  const sistemaFiltro = sistemaFijo(filtros) ?? alcance.sistema;
  return {
    ...filtros, sistemaFiltro,
    diagnosticos: alcance.seleccion.length ? JSON.stringify(alcance.seleccion.map((id) => JSON.parse(id))) : undefined,
  };
}

const delSistema = (filas: FilaDiagnostico[], sistema?: string) => filas.filter((fila) => !sistema || fila.sistema === sistema);

export function DemografiaDiagnosticos({ data, filtros, alcance, onAlcance, dimension, onDimension }: {
  data: AnaliticaDiagnosticos; filtros: FiltrosAnalitica; alcance: AlcanceDemografia; onAlcance: (alcance: AlcanceDemografia) => void;
  dimension: DimensionDemografica; onDimension: (dimension: DimensionDemografica) => void;
}) {
  const fijo = sistemaFijo(filtros);
  const sistema = fijo ?? alcance.sistema;
  const opciones = delSistema(data.diagnosticos, sistema);
  const existentes = new Set(opciones.map(({ id }) => id));
  const seleccion = alcance.seleccion.filter((id) => existentes.has(id));
  const consulta = filtrosDemografia(filtros, { sistema, seleccion });
  const clave = JSON.stringify(consulta);
  const [resultado, setResultado] = useState<{ clave: string; datos: DemografiaSeleccion | null }>();
  const [reintento, setReintento] = useState(0);
  const datos = resultado?.clave === clave ? resultado.datos : undefined;

  useEffect(() => {
    const controller = new AbortController();
    const temporizador = window.setTimeout(() => {
      reportesApi.getDemografiaDiagnosticos(JSON.parse(clave), controller.signal)
        .then((respuesta) => { if (!controller.signal.aborted) setResultado({ clave, datos: respuesta }); })
        .catch(() => { if (!controller.signal.aborted) setResultado({ clave, datos: null }); });
    }, 250);
    return () => { window.clearTimeout(temporizador); controller.abort(); };
  }, [clave, reintento]);

  return (
    <>
      <Card padding="sm" className={`space-y-3 ${superficie}`}>
        <div className="grid gap-3 md:grid-cols-[auto_minmax(0,1fr)] md:items-start">
          <div className="space-y-1">
            <p className="text-sm font-medium">Sistema</p>
            <BotonesSistema etiqueta="Sistema de la demografía" valor={sistema} fijo={fijo}
              onChange={(nuevo) => onAlcance({ sistema: nuevo, seleccion: seleccion.filter((id) => !nuevo || JSON.parse(id)[0] === nuevo) })} />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-medium">Diagnósticos que se reflejan</p>
            <SelectorDiagnosticos opciones={opciones} seleccion={seleccion} onChange={(nueva) => onAlcance({ sistema, seleccion: nueva })} />
          </div>
        </div>
        <p role="status" className={`text-sm ${secundario}`}>
          {datos === undefined ? 'Calculando…' : datos === null ? 'No se pudo calcular la demografía.' : <>
            <strong className="text-slate-900 dark:text-slate-100">{numero.format(datos.pacientes)}</strong> pacientes únicos
            {datos.edadPromedio !== null && <> · edad promedio <strong className="text-slate-900 dark:text-slate-100">{numero.format(datos.edadPromedio)} años</strong></>}
            {` · edad al ${fechaDia(filtros.fechaFin)}`}
          </>}
        </p>
      </Card>
      {datos === undefined && <div role="status" aria-label="Cargando demografía" className="grid gap-3 lg:grid-cols-2">
        <Skeleton className="h-56 dark:bg-slate-800" /><Skeleton className="h-56 dark:bg-slate-800" /></div>}
      {datos === null && <Card className={superficie}><p role="alert" className="text-sm">No se pudo cargar la demografía.{' '}
        <button type="button" className="underline" onClick={() => { setResultado(undefined); setReintento((valor) => valor + 1); }}>Reintentar</button></p></Card>}
      {datos && <div className="grid gap-3 lg:grid-cols-2">
        <EdadesDemografia datos={datos} />
        <TarjetaGrafico titulo="Pacientes por género" nota="Género registrado en la ficha del paciente">
          <BarrasPacientes total={datos.pacientes} filas={datos.porGenero.map(({ nombre, pacientes }) => ({ nombre: generoLabel(nombre), pacientes }))} />
        </TarjetaGrafico>
      </div>}
      <MatrizDiagnosticos data={data} filas={seleccion.length ? opciones.filter(({ id }) => seleccion.includes(id)) : opciones}
        dimension={dimension} onDimension={onDimension} />
    </>
  );
}

function BarrasPacientes({ filas, total }: { filas: Array<{ nombre: string; pacientes: number }>; total: number }) {
  if (!total) return <VacioGrafico />;
  return <ol className="space-y-2">
    {filas.map(({ nombre, pacientes }) => <li key={nombre} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
      <span className="break-words">{nombre}</span>
      <span aria-hidden="true" className="block h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
        <span className="block h-full rounded-full bg-primary-600" style={{ width: `${100 * proporcion(pacientes, total)}%` }} />
      </span>
      <span className={`whitespace-nowrap text-right tabular-nums ${secundario}`}>{numero.format(pacientes)} · {porCiento(pacientes, total)}</span>
    </li>)}
  </ol>;
}

function EdadesDemografia({ datos }: { datos: DemografiaSeleccion }) {
  const mapa = new Map(datos.porEdad.map((fila) => [fila.nombre, fila.pacientes]));
  const valores = gruposEdad.filter(({ id }) => id !== 'sin-dato' || mapa.has(id)).map(({ id, nombre }) => ({ id, nombre, pacientes: mapa.get(id) ?? 0 }));
  const tope = Math.max(1, ...valores.map(({ pacientes }) => pacientes));
  return (
    <TarjetaGrafico titulo="Pacientes por grupo etario" nota="Años cumplidos al cierre del período">
      {datos.pacientes ? <ol className="grid grid-cols-3 gap-3 sm:grid-cols-7">
        {valores.map(({ id, nombre, pacientes }) => <li key={id} title={`${nombre}: ${pacientes} pacientes`} className="min-w-0 text-center">
          <div className="mb-2 flex h-28 items-end rounded-md bg-slate-50 px-2 dark:bg-slate-800" aria-hidden="true">
            <div className="w-full rounded-t bg-primary-600" style={{ height: `${100 * proporcion(pacientes, tope)}%` }} />
          </div>
          <span className="block text-xs font-semibold">{nombre}</span>
          <span className={`text-xs tabular-nums ${secundario}`}>{numero.format(pacientes)} · {porCiento(pacientes, datos.pacientes)}</span>
        </li>)}
      </ol> : <VacioGrafico />}
    </TarjetaGrafico>
  );
}

function MatrizDiagnosticos({ data, filas, dimension, onDimension }: {
  data: AnaliticaDiagnosticos; filas: FilaDiagnostico[]; dimension: DimensionDemografica; onDimension: (dimension: DimensionDemografica) => void;
}) {
  const [page, setPage] = useState(1);
  const cruce = dimension === 'edad' ? data.demografia.cruceEdad : data.demografia.cruceGenero;
  const grupos = dimension === 'edad'
    ? gruposEdad.filter(({ id }) => id !== 'sin-dato' || cruce.some((fila) => fila.grupo === id)).map(({ id }) => ({ id, nombre: edadLabel(id) }))
    : Array.from(new Set(cruce.map(({ grupo }) => grupo))).sort((a, b) => a.localeCompare(b, 'es')).map((id) => ({ id, nombre: generoLabel(id) }));
  const valores = useMemo(() => new Map(cruce.map(({ id, grupo, pacientes }) => [JSON.stringify([id, grupo]), pacientes])), [cruce]);
  const limite = 10;
  const pagina = Math.min(page, Math.max(1, Math.ceil(filas.length / limite)));
  const visibles = filas.slice((pagina - 1) * limite, pagina * limite);
  return (
    <Card className={`space-y-3 ${superficie}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">Pacientes de cada diagnóstico por {dimension === 'edad' ? 'grupo etario' : 'género'}</h3>
          <p className={`text-sm ${secundario}`}>Muestra los mismos diagnósticos que los gráficos de arriba.</p>
        </div>
        <select aria-label="Cruce demográfico" value={dimension} className={`${campoAnalitica} w-auto`}
          onChange={(event) => { onDimension(event.target.value === 'edad' ? 'edad' : 'genero'); setPage(1); }}>
          <option value="edad">Por grupo etario</option><option value="genero">Por género</option>
        </select>
      </div>
      {visibles.length ? <>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">Pacientes de cada diagnóstico por {dimension === 'edad' ? 'grupo etario' : 'género'}</caption>
            <thead className="bg-slate-50 text-left dark:bg-slate-800"><tr>
              <th scope="col" className="px-3 py-2">Diagnóstico</th>
              {grupos.map(({ id, nombre }) => <th key={id} scope="col" className="whitespace-nowrap px-3 py-2 text-right">{nombre}</th>)}
            </tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {visibles.map((fila) => <tr key={fila.id}>
                <th scope="row" className="min-w-48 px-3 py-2 text-left font-medium">
                  <span className={`mr-1.5 font-mono text-xs font-semibold ${secundario}`}>{sistemaLabel(fila.sistema)} {fila.codigo}</span>{fila.nombre}
                </th>
                {grupos.map(({ id }) => {
                  const pacientes = valores.get(JSON.stringify([fila.id, id])) ?? 0;
                  return <td key={id} className={`px-3 py-2 text-right tabular-nums ${pacientes ? '' : 'text-slate-400 dark:text-slate-500'}`}>{pacientes}</td>;
                })}
              </tr>)}
            </tbody>
          </table>
        </div>
        <ReportPagination page={pagina} limit={limite} total={filas.length} onPageChange={setPage} />
      </> : <VacioGrafico />}
    </Card>
  );
}
