import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import type { AnaliticaDiagnosticos, DimensionDemografica, DistribucionDiagnostica, FilaDiagnostico } from '@/types/diagnosticos-analitica';
import { TarjetaGrafico, VacioGrafico } from './GraficosAnaliticaDiagnosticos';
import {
  campoAnalitica, completarGeneros, edadLabel, fechaDia, generoLabel, gruposEdad, numero, porCiento, proporcion, secundario, sistemaLabel, superficie,
} from './analitica.utils';
import { ReportPagination } from './ReportPagination';

/** Demografía de los pacientes que cumplen los filtros y los diagnósticos marcados en el panel lateral. */
export function DemografiaDiagnosticos({ data, referencia, dimension, onDimension }: {
  data: AnaliticaDiagnosticos; referencia: string; dimension: DimensionDemografica; onDimension: (dimension: DimensionDemografica) => void;
}) {
  const { porEdad, porGenero, edadPromedio } = data.demografia;
  const pacientes = data.total.pacientes;
  return (
    <>
      <p className={`text-sm ${secundario}`}>
        <strong className="text-neutral-900 dark:text-neutral-100">{numero.format(pacientes)}</strong> pacientes únicos
        {edadPromedio !== null && <> · edad promedio <strong className="text-neutral-900 dark:text-neutral-100">{numero.format(edadPromedio)} años</strong></>}
        {` · edad al ${fechaDia(referencia)}`}
      </p>
      <div className="grid gap-3 lg:grid-cols-2">
        <EdadesDemografia porEdad={porEdad} total={pacientes} />
        <TarjetaGrafico titulo="Pacientes por género" nota="Género registrado en la ficha del paciente">
          <BarrasPacientes total={pacientes} filas={completarGeneros(porGenero).map(({ nombre, pacientes: n }) => ({ nombre: generoLabel(nombre), pacientes: n }))} />
        </TarjetaGrafico>
      </div>
      <MatrizDiagnosticos data={data} filas={data.diagnosticos} dimension={dimension} onDimension={onDimension} />
    </>
  );
}

function BarrasPacientes({ filas, total }: { filas: Array<{ nombre: string; pacientes: number }>; total: number }) {
  if (!total) return <VacioGrafico />;
  return <ol className="space-y-2">
    {filas.map(({ nombre, pacientes }) => <li key={nombre} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
      <span className="wrap-break-word">{nombre}</span>
      <span aria-hidden="true" className="block h-2 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-700">
        <span className="block h-full rounded-full bg-primary-600" style={{ width: `${100 * proporcion(pacientes, total)}%` }} />
      </span>
      <span className={`whitespace-nowrap text-right tabular-nums ${secundario}`}>{numero.format(pacientes)} · {porCiento(pacientes, total)}</span>
    </li>)}
  </ol>;
}

function EdadesDemografia({ porEdad, total }: { porEdad: DistribucionDiagnostica[]; total: number }) {
  const mapa = new Map(porEdad.map((fila) => [fila.nombre, fila.pacientes]));
  const valores = gruposEdad.filter(({ id }) => id !== 'sin-dato' || mapa.has(id)).map(({ id, nombre }) => ({ id, nombre, pacientes: mapa.get(id) ?? 0 }));
  const tope = Math.max(1, ...valores.map(({ pacientes }) => pacientes));
  return (
    <TarjetaGrafico titulo="Pacientes por grupo etario" nota="Años cumplidos al cierre del período">
      {total ? <ol className="grid grid-cols-3 gap-3 sm:grid-cols-7">
        {valores.map(({ id, nombre, pacientes }) => <li key={id} title={`${nombre}: ${pacientes} pacientes`} className="min-w-0 text-center">
          <div className="mb-2 flex h-28 items-end rounded-md bg-neutral-50 px-2 dark:bg-neutral-800" aria-hidden="true">
            <div className="w-full rounded-t bg-primary-600" style={{ height: `${100 * proporcion(pacientes, tope)}%` }} />
          </div>
          <span className="block text-xs font-semibold">{nombre}</span>
          <span className={`text-xs tabular-nums ${secundario}`}>{numero.format(pacientes)} · {porCiento(pacientes, total)}</span>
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
    : completarGeneros(cruce.map(({ grupo }) => ({ nombre: grupo, pacientes: 0 })))
      .filter((fila, indice, todas) => todas.findIndex(({ nombre }) => nombre === fila.nombre) === indice)
      .map(({ nombre }) => ({ id: nombre, nombre: generoLabel(nombre) }));
  const valores = useMemo(() => new Map(cruce.map(({ id, grupo, pacientes }) => [JSON.stringify([id, grupo]), pacientes])), [cruce]);
  const limite = 10;
  const pagina = Math.min(page, Math.max(1, Math.ceil(filas.length / limite)));
  const visibles = filas.slice((pagina - 1) * limite, pagina * limite);
  return (
    <Card className={`space-y-3 ${superficie}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">Pacientes de cada diagnóstico por {dimension === 'edad' ? 'grupo etario' : 'género'}</h3>
          <p className={`text-sm ${secundario}`}>Diagnósticos marcados en el panel lateral, o todos si no hay ninguno marcado.</p>
        </div>
        <select aria-label="Cruce demográfico" value={dimension} className={`${campoAnalitica} w-auto`}
          onChange={(event) => { onDimension(event.target.value === 'edad' ? 'edad' : 'genero'); setPage(1); }}>
          <option value="edad">Por grupo etario</option><option value="genero">Por género</option>
        </select>
      </div>
      {visibles.length ? <>
        <div>
          <table role="table" className="responsive-list-table w-full border-collapse text-sm">
            <caption className="sr-only">Pacientes de cada diagnóstico por {dimension === 'edad' ? 'grupo etario' : 'género'}</caption>
            <thead role="rowgroup" className="bg-neutral-50 text-left dark:bg-neutral-800"><tr>
              <th scope="col" className="px-3 py-2 xl:w-2/5">Diagnóstico</th>
              {grupos.map(({ id, nombre }) => <th key={id} scope="col" className="px-3 py-2 text-right">{nombre}</th>)}
            </tr></thead>
            <tbody role="rowgroup" className="divide-y divide-neutral-100 dark:divide-neutral-700">
              {visibles.map((fila) => <tr role="row" key={fila.id}>
                <th scope="row" className="px-3 py-2 text-left font-medium">
                  <span className={`mr-1.5 font-mono text-xs font-semibold ${secundario}`}>{sistemaLabel(fila.sistema)} {fila.codigo}</span>{fila.nombre}
                </th>
                {grupos.map(({ id, nombre }) => {
                  const pacientes = valores.get(JSON.stringify([fila.id, id])) ?? 0;
                  return <td role="cell" data-label={nombre} key={id} className={`px-3 py-2 text-right tabular-nums ${pacientes ? '' : 'text-neutral-400 dark:text-neutral-500'}`}>{pacientes}</td>;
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
