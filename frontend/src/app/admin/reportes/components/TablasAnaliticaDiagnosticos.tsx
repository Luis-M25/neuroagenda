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
  { campo: 'sistema', texto: 'Sistema' }, { campo: 'codigo', texto: 'Código' }, { campo: 'nombre', texto: 'Diagnóstico' },
  { campo: 'pacientes', texto: 'Pacientes' }, { campo: 'registros', texto: 'Registros' },
  { campo: 'presuntivos', texto: 'Presuntivos' }, { campo: 'confirmados', texto: 'Confirmados' }, { campo: 'porcentaje', texto: '% pacientes' },
] as const;
type Columna = typeof columnas[number]['campo'];
const porPagina = [10, 25, 50, 100];
const filaHover = 'hover:bg-slate-50 dark:hover:bg-slate-800';
const cabecera = 'bg-slate-50 text-left dark:bg-slate-800';

export function TablaAgrupadaDiagnosticos({ data, buscar, onBuscar, onDetalle, clinico }: {
  data: AnaliticaDiagnosticos; buscar: string; onBuscar: (texto: string) => void; onDetalle: (fila: FilaDiagnostico) => void; clinico: boolean;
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
          <h3 className="text-base font-semibold">{clinico ? 'Ranking clínico completo' : 'Detalle de diagnósticos'}</h3>
          <p className={`text-sm ${secundario}`}>{numero.format(ordenados.length)} diagnósticos agrupados · % sobre {numero.format(data.basePacientes)} pacientes de la base</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-sm">Buscar en la tabla
            <input type="search" value={buscar} maxLength={120} className={`${campoAnalitica} block`}
              placeholder="Código o diagnóstico" onChange={(event) => { onBuscar(event.target.value); setPage(1); }} />
          </label>
          <LimiteTabla limit={limit} onChange={(nuevo) => { setLimit(nuevo); setPage(1); }} />
        </div>
      </div>
      {ordenados.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Diagnósticos agrupados por sistema y código</caption>
            <thead className={cabecera}>
              <tr>
                {columnas.map(({ campo, texto }, index) => {
                  const activo = orden.campo === campo;
                  const Icono = activo ? (orden.ascendente ? ArrowUp : ArrowDown) : ArrowUpDown;
                  return <th key={campo} scope="col" className={`whitespace-nowrap px-3 py-2 ${index >= 3 ? 'text-right' : ''}`}
                    aria-sort={activo ? (orden.ascendente ? 'ascending' : 'descending') : undefined}>
                    <button type="button" className="inline-flex items-center gap-1 rounded hover:underline focus-visible:ring-2 focus-visible:ring-primary-500"
                      onClick={() => { setOrden({ campo, ascendente: activo ? !orden.ascendente : index < 3 }); setPage(1); }}>
                      {texto}<Icono size={13} aria-hidden="true" />
                    </button>
                  </th>;
                })}
                <th scope="col" className="px-3 py-2">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
              {ordenados.slice((paginaValida - 1) * limit, paginaValida * limit).map((fila) => (
                <tr key={fila.id} className={filaHover}>
                  <td className={`whitespace-nowrap px-3 py-2 font-semibold ${fila.sistema === 'DSM5' ? 'text-violet-700 dark:text-violet-300' : 'text-primary-800 dark:text-primary-200'}`}>{sistemaLabel(fila.sistema)}</td>
                  <td className="whitespace-nowrap px-3 py-2 font-mono">{fila.codigo}</td>
                  <th scope="row" className="min-w-48 px-3 py-2 text-left font-medium" title={fila.nombre}>{fila.nombre}</th>
                  {[fila.pacientes, fila.registros, fila.presuntivos, fila.confirmados].map((valor, index) => (
                    <td key={index} className="px-3 py-2 text-right tabular-nums">{numero.format(valor)}</td>
                  ))}
                  <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">{porCiento(fila.pacientes, data.basePacientes)}</td>
                  <td className="px-3 py-2"><Button type="button" size="sm" variant="ghost" className="whitespace-nowrap"
                    aria-label={`Ver detalle: ${sistemaLabel(fila.sistema)} ${fila.codigo} ${fila.nombre}`} onClick={() => onDetalle(fila)}>Ver detalle</Button></td>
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

export function TablaRegistrosDiagnosticos({ filtros, onDetalle }: {
  filtros: FiltrosAnalitica; onDetalle: (registro: RegistroAnalitica) => void;
}) {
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
        <div><h3 className="text-base font-semibold">Registros diagnósticos individuales</h3>
          <p className={`text-sm ${secundario}`}>Información de consulta · ordenada del registro más reciente al más antiguo.</p>
        </div>
        <LimiteTabla limit={limit} onChange={(nuevo) => { setLimit(nuevo); setPage(1); }} />
      </div>
      {datos === undefined && <div role="status" aria-label="Cargando registros"><Skeleton className="h-56 w-full" /></div>}
      {datos === null && <p role="alert" className="text-sm">No se pudieron cargar los registros.{' '}
        <button type="button" className="underline" onClick={() => setReintento((valor) => valor + 1)}>Reintentar</button></p>}
      {datos && (datos.items.length ? (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Registros diagnósticos individuales</caption>
              <thead className={cabecera}><tr>
                {['Fecha', 'Identificación', 'Paciente', 'Sistema', 'Código', 'Diagnóstico', 'Especialidad', 'Especialista', 'Estado', 'Firma HC', 'Acciones'].map((label) =>
                  <th key={label} scope="col" className="whitespace-nowrap px-3 py-2">{label}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                {datos.items.map((fila) => <tr key={fila.id} className={filaHover}>
                  {[formatFechaEc(fila.fecha), fila.identificacion, fila.paciente, sistemaLabel(fila.sistema), fila.codigo,
                    fila.descripcion, fila.especialidad, fila.especialista, estadoDiagnosticoLabel(fila.estado), fila.firmada ? 'Firmada' : 'Sin firmar']
                    .map((valor, index) => <td key={index} className={`px-3 py-2 ${index === 5 ? 'min-w-40' : 'whitespace-nowrap'}`}>{valor}</td>)}
                  <td className="px-3 py-2"><Button type="button" size="sm" variant="ghost" onClick={() => onDetalle(fila)}
                    aria-label={`Ver registro del ${formatFechaEc(fila.fecha)}: ${fila.paciente}`}>Ver</Button></td>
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
