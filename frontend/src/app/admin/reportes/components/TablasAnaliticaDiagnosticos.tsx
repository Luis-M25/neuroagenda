import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { reportesApi } from '@/lib/api/reportes.api';
import type { AnaliticaDiagnosticos, FilaDiagnostico, FiltrosAnalitica, RegistroAnalitica } from '@/types/diagnosticos-analitica';
import type { ReportePaginado } from '@/types/reportes';
import { VacioGrafico } from './GraficosAnaliticaDiagnosticos';
import { campoAnalitica, estadoDiagnosticoLabel, normalizarTexto, numero, porCiento, secundario, sistemaLabel, superficie } from './analitica.utils';
import { ReportPagination } from './ReportPagination';
import { formatFechaEc } from './reportes.utils';

const columnas = [
  { campo: 'codigo', texto: 'Código' }, { campo: 'nombre', texto: 'Diagnóstico' },
  { campo: 'pacientes', texto: 'Pacientes' }, { campo: 'porcentaje', texto: '%' }, { campo: 'registros', texto: 'Registros' },
  { campo: 'confirmados', texto: 'Definitivos' }, { campo: 'presuntivos', texto: 'Presuntivos' },
] as const;
const numericas = 2;
type Columna = typeof columnas[number]['campo'];
const porPagina = [10, 25, 50, 100];
const filaHover = 'hover:bg-neutral-50 dark:hover:bg-neutral-800';
const cabecera = 'bg-neutral-50 text-left dark:bg-neutral-800';

export function TablaAgrupadaDiagnosticos({ data, buscar, onBuscar, onDetalle }: {
  data: AnaliticaDiagnosticos; buscar: string; onBuscar: (texto: string) => void; onDetalle: (fila: FilaDiagnostico) => void;
}) {
  const [orden, setOrden] = useState<{ campo: Columna; ascendente: boolean }>({ campo: 'pacientes', ascendente: false });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const ordenados = useMemo(() => {
    const q = normalizarTexto(buscar);
    const campo = orden.campo === 'porcentaje' ? 'pacientes' : orden.campo;
    return data.diagnosticos.filter((fila) => normalizarTexto(`${sistemaLabel(fila.sistema)} ${fila.codigo} ${fila.nombre}`).includes(q))
      .sort((a, b) => {
        const x = a[campo];
        const y = b[campo];
        const resultado = typeof x === 'number' && typeof y === 'number'
          ? x - y : String(x).localeCompare(String(y), 'es', { numeric: true });
        return resultado * (orden.ascendente ? 1 : -1) || a.id.localeCompare(b.id);
      });
  }, [data.diagnosticos, buscar, orden]);
  const paginaValida = Math.min(page, Math.max(1, Math.ceil(ordenados.length / limit)));
  return (
    <Card className={`space-y-3 ${superficie}`}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold">Todos los diagnósticos</h3>
          <p className={`text-sm ${secundario}`}>{numero.format(ordenados.length)} diagnósticos · % sobre {numero.format(data.basePacientes)} pacientes · seleccione uno para ver sus pacientes</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <input type="search" aria-label="Buscar en la tabla" value={buscar} maxLength={120} className={`${campoAnalitica} w-56`}
            placeholder="Buscar código o diagnóstico" onChange={(event) => { onBuscar(event.target.value); setPage(1); }} />
          <LimiteTabla limit={limit} onChange={(nuevo) => { setLimit(nuevo); setPage(1); }} />
        </div>
      </div>
      {ordenados.length ? (
        <div>
          <table role="table" className="responsive-list-table responsive-list-ordenable w-full text-sm">
            <caption className="sr-only">Diagnósticos agrupados por sistema y código</caption>
            <thead role="rowgroup" className={cabecera}>
              <tr role="row">
                {columnas.map(({ campo, texto }, index) => {
                  const activo = orden.campo === campo;
                  const Icono = activo ? (orden.ascendente ? ArrowUp : ArrowDown) : ArrowUpDown;
                  return <th key={campo} scope="col" className={`px-1 py-2 text-xs ${campo === 'nombre' ? 'xl:w-[30%]' : ''} ${index >= numericas ? 'text-right' : ''}`}
                    aria-sort={activo ? (orden.ascendente ? 'ascending' : 'descending') : undefined}>
                    <button type="button" className="inline-flex items-center gap-1 rounded hover:underline focus-visible:ring-2 focus-visible:ring-primary-500"
                      onClick={() => { setOrden({ campo, ascendente: activo ? !orden.ascendente : index < numericas }); setPage(1); }}>
                      {texto}<Icono size={13} aria-hidden="true" />
                    </button>
                  </th>;
                })}
              </tr>
            </thead>
            <tbody role="rowgroup" className="divide-y divide-neutral-100 dark:divide-neutral-700">
              {ordenados.slice((paginaValida - 1) * limit, paginaValida * limit).map((fila) => (
                <tr role="row" key={fila.id} className={filaHover}>
                  <td role="cell" data-label="Código" className="px-2 py-2 font-mono">
                    <span className={`block text-xs font-semibold ${fila.sistema === 'DSM5' ? 'text-violet-700 dark:text-violet-300' : 'text-primary-800 dark:text-primary-200'}`}>{sistemaLabel(fila.sistema)}</span>
                    {fila.codigo}
                  </td>
                  <th scope="row" className="px-2 py-2 text-left font-medium">
                    <button type="button" className="rounded text-left hover:text-primary-800 hover:underline focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:text-primary-200"
                      aria-label={`Ver detalle: ${sistemaLabel(fila.sistema)} ${fila.codigo} ${fila.nombre}`} onClick={() => onDetalle(fila)}>{fila.nombre}</button>
                  </th>
                  <td role="cell" data-label="Pacientes" className="px-3 py-2 text-right font-semibold tabular-nums">{numero.format(fila.pacientes)}</td>
                  <td role="cell" data-label="%" className={`px-2 py-2 xl:whitespace-nowrap text-right tabular-nums ${secundario}`}>{porCiento(fila.pacientes, data.basePacientes)}</td>
                  {[fila.registros, fila.confirmados, fila.presuntivos].map((valor, index) => (
                    <td role="cell" data-label={['Registros', 'Definitivos', 'Presuntivos'][index]} key={index} className="px-3 py-2 text-right tabular-nums">{numero.format(valor)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <VacioGrafico />}
      {ordenados.length > 0 && <ReportPagination page={paginaValida} limit={limit} total={ordenados.length} onPageChange={setPage} />}
    </Card>
  );
}

function LimiteTabla({ limit, onChange }: { limit: number; onChange: (limite: number) => void }) {
  return (
    <label className="text-sm">Por página
      <select value={limit} className={`${campoAnalitica} block`} onChange={(event) => onChange(Number(event.target.value))}>
        {porPagina.map((cantidad) => <option key={cantidad} value={cantidad}>{cantidad}</option>)}
      </select>
    </label>
  );
}

export function TablaRegistrosDiagnosticos({ filtros }: { filtros: FiltrosAnalitica }) {
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [reintento, setReintento] = useState(0);
  const [resultado, setResultado] = useState<{ clave: string; datos: ReportePaginado<RegistroAnalitica> | null }>();
  const clave = `${page}:${limit}:${reintento}`;
  const datos = resultado?.clave === clave ? resultado.datos : undefined;
  useEffect(() => {
    const controller = new AbortController();
    reportesApi.getRegistrosAnalitica({ ...filtros, page, limit }, controller.signal)
      .then((respuesta) => { if (!controller.signal.aborted) setResultado({ clave, datos: respuesta }); })
      .catch(() => { if (!controller.signal.aborted) setResultado({ clave, datos: null }); });
    return () => controller.abort();
  }, [filtros, page, limit, clave]);

  return (
    <Card className={`space-y-3 ${superficie}`}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h3 className="text-base font-semibold">Registros individuales</h3>
          <p className={`text-sm ${secundario}`}>{datos ? `${numero.format(datos.total)} registros · ` : ''}del más reciente al más antiguo</p>
        </div>
        <LimiteTabla limit={limit} onChange={(nuevo) => { setLimit(nuevo); setPage(1); }} />
      </div>
      {datos === undefined && <div role="status" aria-label="Cargando registros"><Skeleton className="h-56 w-full" /></div>}
      {datos === null && <p role="alert" className="text-sm">No se pudieron cargar los registros.{' '}
        <button type="button" className="underline" onClick={() => setReintento((valor) => valor + 1)}>Reintentar</button></p>}
      {datos && (datos.items.length ? (
        <>
          <div>
            <table role="table" className="responsive-list-table w-full text-sm">
              <caption className="sr-only">Registros diagnósticos individuales</caption>
              <thead role="rowgroup" className={cabecera}><tr role="row">
                {['Fecha', 'Paciente', 'Diagnóstico', 'Especialista', 'Estado', 'Firma HC'].map((label) =>
                  <th key={label} scope="col" className={`px-3 py-2 ${label === 'Diagnóstico' ? 'xl:w-[30%]' : ''}`}>{label}</th>)}
              </tr></thead>
              <tbody role="rowgroup" className="divide-y divide-neutral-100 dark:divide-neutral-700">
                {datos.items.map((fila) => <tr role="row" key={fila.id} className={`align-top ${filaHover}`}>
                  <td role="cell" data-label="Fecha" className="px-3 py-2 tabular-nums">{formatFechaEc(fila.fecha)}</td>
                  <td role="cell" data-label="Paciente" className="px-3 py-2"><span className="block">{fila.paciente}</span>
                    <span className={`text-xs ${secundario}`}>{fila.identificacion}</span></td>
                  <td role="cell" data-label="Diagnóstico" data-wide="" className="px-3 py-2"><span className={`mr-1.5 font-mono text-xs font-semibold ${secundario}`}>{sistemaLabel(fila.sistema)} {fila.codigo}</span>
                    {fila.descripcion}</td>
                  <td role="cell" data-label="Especialista" className="px-3 py-2"><span className="block">{fila.especialista}</span>
                    <span className={`text-xs ${secundario}`}>{fila.especialidad}</span></td>
                  <td role="cell" data-label="Estado" className="px-3 py-2">
                    <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${fila.estado === 'DEFINITIVO' ? 'bg-success-50 text-success-800 dark:bg-neutral-800 dark:text-success-300' : 'bg-warning-50 text-warning-800 dark:bg-neutral-800 dark:text-warning-300'}`}>
                      {estadoDiagnosticoLabel(fila.estado)}
                    </span>
                  </td>
                  <td role="cell" data-label="Firma HC" className={`px-3 py-2 text-xs ${secundario}`}>{fila.firmada ? 'Firmada' : 'Sin firmar'}</td>
                </tr>)}
              </tbody>
            </table>
          </div>
          <ReportPagination page={page} limit={limit} total={datos.total} onPageChange={setPage} />
        </>
      ) : (
        <>
          <VacioGrafico />
          {page > 1 && <Button type="button" onClick={() => setPage(1)}>Volver a la primera página</Button>}
        </>
      ))}
    </Card>
  );
}
