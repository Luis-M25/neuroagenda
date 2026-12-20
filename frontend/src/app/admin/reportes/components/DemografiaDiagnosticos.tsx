import { useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import type { AnaliticaDiagnosticos, CruceDemografico, DimensionDemografica } from '@/types/diagnosticos-analitica';
import { DonutDiagnosticos, TarjetaGrafico, VacioGrafico } from './GraficosAnaliticaDiagnosticos';
import { campoAnalitica, edadLabel, fechaDia, gruposEdad, numero, porCiento, proporcion, secundario, sistemaLabel, superficie } from './analitica.utils';
import { ReportPagination } from './ReportPagination';

export function DemografiaDiagnosticos({ data, referencia, dimension, onDimension }: {
  data: AnaliticaDiagnosticos; referencia: string; dimension: DimensionDemografica; onDimension: (dimension: DimensionDemografica) => void;
}) {
  const { porEdad, porGenero, edadPromedio, cruceEdad, cruceGenero } = data.demografia;
  const poblacion = data.total.pacientes;
  const mapaEdad = new Map(porEdad.map((fila) => [fila.nombre, fila.pacientes]));
  const valores = gruposEdad
    .filter(({ id }) => id !== 'sin-dato' || mapaEdad.has(id))
    .map(({ id, nombre }) => ({ id, nombre, pacientes: mapaEdad.get(id) ?? 0 }));
  const tope = Math.max(1, ...valores.map(({ pacientes }) => pacientes));
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2">
          <TarjetaGrafico titulo="Pacientes por grupo etario" nota={`Edad al ${fechaDia(referencia)} · años cumplidos`}>
            {poblacion ? (
              <ol className="grid grid-cols-3 gap-3 sm:grid-cols-7">
                {valores.map(({ id, nombre, pacientes }) => {
                  const descripcion = `${nombre}: ${pacientes} pacientes · ${porCiento(pacientes, poblacion)}`;
                  return (
                    <li key={id} title={descripcion} className="min-w-0 text-center">
                      <div className="mb-2 flex h-28 items-end rounded-md bg-slate-50 px-2 dark:bg-slate-800" aria-hidden="true">
                        <div className="w-full rounded-t bg-primary-600" style={{ height: `${100 * proporcion(pacientes, tope)}%` }} />
                      </div>
                      <span className="block text-xs font-semibold">{id === 'sin-dato' ? 'Sin información' : `${id} años`}</span>
                      <span className={`text-xs tabular-nums ${secundario}`}>{numero.format(pacientes)} · {porCiento(pacientes, poblacion)}</span>
                    </li>
                  );
                })}
              </ol>
            ) : <VacioGrafico />}
          </TarjetaGrafico>
        </div>
        <DonutDiagnosticos titulo="Género registrado" nota="Distribución de pacientes únicos" datos={porGenero} metrica="pacientes" />
      </div>
      <Card className={superficie}>
        <h3 className="text-base font-semibold">Edad promedio</h3>
        <p className="mt-1 text-2xl font-semibold tabular-nums">{edadPromedio === null ? 'Sin información' : `${numero.format(edadPromedio)} años`}</p>
        <p className={`mt-1 text-sm ${secundario}`}>Promedio entre pacientes únicos con fecha de nacimiento válida al {fechaDia(referencia)}.</p>
      </Card>
      <MatrizDiagnosticos data={data} edad={cruceEdad} genero={cruceGenero} dimension={dimension} onDimension={onDimension} />
    </>
  );
}

function MatrizDiagnosticos({ data, edad, genero, dimension, onDimension }: {
  data: AnaliticaDiagnosticos; edad: CruceDemografico[]; genero: CruceDemografico[];
  dimension: DimensionDemografica; onDimension: (dimension: DimensionDemografica) => void;
}) {
  const [page, setPage] = useState(1);
  const filas = dimension === 'edad' ? edad : genero;
  const grupos = dimension === 'edad' ? gruposEdad
    .filter(({ id }) => id !== 'sin-dato' || data.demografia.porEdad.some((fila) => fila.nombre === id))
    .map(({ id }) => ({ id, nombre: id === 'sin-dato' ? edadLabel(id) : `${id} años` }))
    : data.demografia.porGenero.map(({ nombre }) => ({ id: nombre, nombre }));
  const valores = useMemo(() => new Map(filas.map(({ id, grupo, pacientes }) => [JSON.stringify([id, grupo]), pacientes])), [filas]);
  const limite = 10;
  const pagina = Math.min(page, Math.max(1, Math.ceil(data.diagnosticos.length / limite)));
  const visibles = data.diagnosticos.slice((pagina - 1) * limite, pagina * limite);
  const maximo = filas.reduce((max, fila) => Math.max(max, fila.pacientes), 0);
  return (
    <Card className={`space-y-3 ${superficie}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">Diagnósticos por {dimension === 'edad' ? 'grupo etario' : 'género registrado'}</h3>
          <p className={`text-sm ${secundario}`}>Pacientes únicos por combinación. El valor numérico acompaña a la intensidad de color.</p>
        </div>
        <select aria-label="Cruce demográfico" value={dimension} className={`${campoAnalitica} w-auto`}
          onChange={(event) => { onDimension(event.target.value === 'edad' ? 'edad' : 'genero'); setPage(1); }}>
          <option value="edad">Grupo etario</option><option value="genero">Género registrado</option>
        </select>
      </div>
      {visibles.length ? (
        <>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <caption className="sr-only">Matriz demográfica de diagnósticos</caption>
              <thead className="bg-slate-50 text-left dark:bg-slate-800"><tr>
                <th scope="col" className="px-3 py-2">Diagnóstico</th>
                {grupos.map(({ id, nombre }) => <th key={id} scope="col" className="whitespace-nowrap px-3 py-2 text-right">{nombre}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {visibles.map((fila) => <tr key={fila.id}>
                  <th scope="row" className="min-w-40 px-3 py-2 text-left font-medium">{sistemaLabel(fila.sistema)} {fila.codigo} · {fila.nombre}</th>
                  {grupos.map(({ id }) => {
                    const pacientes = valores.get(JSON.stringify([fila.id, id])) ?? 0;
                    return <td key={id} className="px-3 py-2 text-right tabular-nums"
                      style={{ backgroundColor: `rgba(35, 165, 184, ${proporcion(pacientes, maximo) * 0.2})` }}>{pacientes}</td>;
                  })}
                </tr>)}
              </tbody>
            </table>
          </div>
          <ReportPagination page={pagina} limit={limite} total={data.diagnosticos.length} onPageChange={setPage} />
        </>
      ) : <VacioGrafico />}
    </Card>
  );
}
