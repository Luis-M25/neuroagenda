import { useState, type ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type {
  AgrupacionDiagnostica, AnaliticaDiagnosticos, DistribucionDiagnostica, FilaDiagnostico, FiltrosAnalitica,
} from '@/types/diagnosticos-analitica';
import { campoAnalitica, conteoSobreTotal, fechaDia, numero, porCiento, proporcion, secundario, sistemaLabel, superficie } from './analitica.utils';

export const sinDiagnosticos = 'No existen diagnósticos para los filtros seleccionados.';
export const colores = { CIE10: '#23a5b8', DSM5: '#8b5cf6', DEFINITIVO: '#16a34a', PRESUNTIVO: '#d97706' };
const alternos = ['#23a5b8', '#8b5cf6', '#c47113', '#4f6dac', '#79865b', '#a35d87'];
type Barra = DistribucionDiagnostica & { id?: string; detalle?: string; color?: string; accion?: () => void };

export function TarjetaGrafico({ titulo, nota, controles, children }: {
  titulo: string; nota?: string; controles?: ReactNode; children: ReactNode;
}) {
  return (
    <Card padding="sm" className={`h-full min-w-0 space-y-3 ${superficie}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{titulo}</h3>
          {nota && <p className={`mt-0.5 text-xs ${secundario}`}>{nota}</p>}
        </div>
        {controles}
      </div>
      {children}
    </Card>
  );
}

export function VacioGrafico() {
  return <p className={`grid min-h-28 place-items-center rounded-lg border border-dashed border-neutral-200 p-4 text-center text-sm dark:border-neutral-700 ${secundario}`}>{sinDiagnosticos}</p>;
}

/** Barras horizontales: una métrica fija por gráfico para que la lectura sea directa. */
function BarrasHorizontales({ datos, metrica, base, compacto = false }: {
  datos: Barra[]; metrica: 'pacientes' | 'registros'; base: number; compacto?: boolean;
}) {
  if (!datos.length) return <VacioGrafico />;
  return (
    <ol className="space-y-2">
      {datos.map(({ id, nombre, pacientes, registros, color, detalle, accion }) => {
        const cantidad = metrica === 'pacientes' ? pacientes : registros;
        const etiqueta = `${nombre}: ${conteoSobreTotal(cantidad, base, metrica)}`;
        const barra = <span aria-hidden="true" className="block h-1.5 min-w-0 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-700">
          <span className="block h-full rounded-full" style={{ width: `${100 * proporcion(cantidad, base)}%`, backgroundColor: color ?? colores.CIE10 }} />
        </span>;
        const cuerpo = compacto ? (
          <span className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_auto] items-center gap-2 text-xs sm:gap-3">
            <span className="wrap-break-word">{nombre}</span>{barra}
            <span className={`min-w-[3ch] text-right tabular-nums ${secundario}`}>{numero.format(cantidad)}</span>
          </span>
        ) : (
          <>
            <span className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 text-xs">
              <span className="min-w-0 wrap-break-word font-medium">
                {detalle && <span className={`mr-1.5 font-mono font-semibold ${secundario}`}>{detalle}</span>}{nombre}
              </span>
              <span className={`whitespace-nowrap tabular-nums ${secundario}`}>{numero.format(cantidad)} · {porCiento(cantidad, base)}</span>
            </span>
            {barra}
          </>
        );
        return (
          <li key={id ?? nombre}>
            {accion ? <button type="button" aria-label={`Ver detalle: ${etiqueta}`} title={etiqueta}
              className="block w-full rounded-md text-left hover:text-primary-800 focus-visible:ring-2 focus-visible:ring-primary-500 dark:hover:text-primary-200"
              onClick={accion}>{cuerpo}</button> : <div title={etiqueta}>{cuerpo}</div>}
          </li>
        );
      })}
    </ol>
  );
}

function RankingDiagnosticos({ data, onDetalle }: { data: AnaliticaDiagnosticos; onDetalle: (fila: FilaDiagnostico) => void }) {
  const filas = [...data.diagnosticos].sort((a, b) => b.pacientes - a.pacientes || a.id.localeCompare(b.id));
  return (
    <TarjetaGrafico titulo={`Diagnósticos por frecuencia (${numero.format(filas.length)})`}
      nota={`Pacientes con cada diagnóstico sobre ${numero.format(data.basePacientes)} pacientes. Un paciente puede tener varios.`}>
      <div className="max-h-104 overflow-y-auto pr-1">
        <BarrasHorizontales metrica="pacientes" base={data.basePacientes}
          datos={filas.map((fila) => ({
            ...fila, detalle: `${sistemaLabel(fila.sistema)} ${fila.codigo}`, color: colores[fila.sistema], accion: () => onDetalle(fila),
          }))} />
      </div>
    </TarjetaGrafico>
  );
}

function GraficoDistribucion({ titulo, datos, base, onElegir }: {
  titulo: string; datos: DistribucionDiagnostica[]; base: number; onElegir?: (nombre: string) => void;
}) {
  const filas = [...datos].sort((a, b) => b.registros - a.registros || a.nombre.localeCompare(b.nombre, 'es'));
  return (
    <TarjetaGrafico titulo={titulo} nota={onElegir ? 'Registros · seleccione una fila para filtrar' : 'Registros diagnósticos'}>
      <BarrasHorizontales compacto metrica="registros" base={base}
        datos={filas.map((fila) => ({ ...fila, accion: onElegir && (() => onElegir(fila.nombre)) }))} />
    </TarjetaGrafico>
  );
}

export function DonutDiagnosticos({ titulo, nota, datos, metrica = 'registros' }: {
  titulo: string; nota: string; datos: DistribucionDiagnostica[]; metrica?: 'pacientes' | 'registros';
}) {
  const total = datos.reduce((suma, fila) => suma + fila[metrica], 0);
  const segmentos = datos.reduce<Array<DistribucionDiagnostica & { inicio: number; fin: number; color: string }>>((acumulado, fila, pos) => {
    const inicio = acumulado.at(-1)?.fin ?? 0;
    return [...acumulado, { ...fila, inicio, fin: inicio + 100 * proporcion(fila[metrica], total), color: alternos[pos % alternos.length] }];
  }, []);
  const visibles = segmentos.filter((fila) => fila[metrica] > 0);
  return (
    <TarjetaGrafico titulo={titulo} nota={nota}>
      {total ? (
        <>
          <div className="relative mx-auto grid h-[116px] w-[116px] place-items-center" role="img"
            aria-label={`${titulo}: ${numero.format(total)} ${metrica === 'pacientes' ? 'pacientes únicos' : 'registros'}`}>
            <div className="absolute inset-0 rounded-full" style={{
              backgroundColor: visibles.length === 1 ? visibles[0].color : undefined,
              backgroundImage: visibles.length > 1
                ? `conic-gradient(${visibles.map(({ inicio, fin, color }) => `${color} ${inicio}% ${fin}%`).join(',')})` : undefined,
            }} />
            <div className="absolute inset-4 grid content-center justify-items-center rounded-full bg-white dark:bg-neutral-900">
              <strong className="text-2xl font-bold leading-tight tabular-nums">{numero.format(total)}</strong>
              <span className={`text-xs ${secundario}`}>{metrica === 'pacientes' ? 'Pacientes' : 'Registros'}</span>
            </div>
          </div>
          <ul className="space-y-1">
            {segmentos.map((fila) => <li key={fila.nombre} className="flex items-center gap-2 py-0.5 text-xs">
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: fila.color }} />
              <span className="grow wrap-break-word">{fila.nombre}</span>
              <span className={`shrink-0 tabular-nums ${secundario}`}>{numero.format(fila[metrica])} · {porCiento(fila[metrica], total)}</span>
            </li>)}
          </ul>
        </>
      ) : <VacioGrafico />}
    </TarjetaGrafico>
  );
}

function TendenciaDiagnosticos({ data, onAgrupar }: { data: AnaliticaDiagnosticos; onAgrupar: (agrupacion: AgrupacionDiagnostica) => void }) {
  const [posicion, setPosicion] = useState<number>();
  const serie = data.tendencia;
  const paso = Math.max(1, Math.ceil(Math.max(0, ...serie.map(({ cie10, dsm5 }) => Math.max(cie10, dsm5))) / 4));
  const tope = paso * 4;
  const x = (indice: number) => serie.length === 1 ? 382 : 44 + (676 * indice / Math.max(1, serie.length - 1));
  const y = (valor: number) => 147 - valor * 129 / tope;
  const activo = posicion === undefined ? undefined : serie[posicion];
  const etiquetas = serie.filter((_, index) => index % Math.max(1, Math.ceil(serie.length / 5)) === 0);
  const dias = serie.length ? (Date.parse(serie[serie.length - 1].hasta) - Date.parse(serie[0].desde)) / 86_400_000 + 1 : 0;
  return (
    <TarjetaGrafico titulo="Evolución de registros"
      controles={<select aria-label="Agrupar evolución por" className={cn(campoAnalitica, 'h-8 w-auto px-2 text-xs')} value={data.agrupacion}
        onChange={(event) => { setPosicion(undefined); onAgrupar(event.target.value as AgrupacionDiagnostica); }}>
        <option value="dia" disabled={dias > 2000}>Por día</option>
        <option value="semana" disabled={dias > 13_994}>Por semana</option>
        <option value="mes" disabled={dias > 60_000}>Por mes</option>
        <option value="anio">Por año</option>
      </select>}>
      {!data.total.registros || !serie.length ? <VacioGrafico /> : (
        <>
          <svg role="img" aria-label="Evolución temporal de registros CIE-10 y DSM-5" viewBox="0 0 740 160" className="w-full"
            onPointerLeave={() => setPosicion(undefined)} onPointerMove={(event) => {
              const caja = event.currentTarget.getBoundingClientRect();
              const coordenada = (event.clientX - caja.left) * 740 / caja.width;
              setPosicion(Math.min(serie.length - 1, Math.max(0, Math.round((coordenada - 44) / 676 * (serie.length - 1)))));
            }}>
            {[0, 1, 2, 3, 4].map((nivel) => (
              <g key={nivel}>
                <line x1="44" x2="720" y1={y(nivel * paso)} y2={y(nivel * paso)} className="stroke-neutral-200 dark:stroke-neutral-700" />
                <text x="36" y={y(nivel * paso) + 4} textAnchor="end" className="fill-neutral-600 text-[12px] dark:fill-neutral-300">{numero.format(nivel * paso)}</text>
              </g>
            ))}
            {(['cie10', 'dsm5'] as const).map((campo) => (
              <g key={campo} stroke={campo === 'cie10' ? colores.CIE10 : colores.DSM5} fill="none">
                <polyline strokeWidth="2.5" strokeDasharray={campo === 'dsm5' ? '5 3' : undefined}
                  points={serie.map((fila, indice) => `${x(indice)},${y(fila[campo])}`).join(' ')} />
                {serie.length <= 24 && serie.map((fila, indice) => <circle key={fila.desde} cx={x(indice)} cy={y(fila[campo])} r="2.5" />)}
              </g>
            ))}
            {posicion !== undefined && <line x1={x(posicion)} x2={x(posicion)} y1="18" y2="147" className="stroke-neutral-500" strokeDasharray="3 4" />}
          </svg>
          <div className={`flex justify-between gap-1 pl-[6%] text-xs tabular-nums ${secundario}`}>
            {etiquetas.map(({ desde }) => <span key={desde} className="hidden sm:inline">{fechaDia(desde)}</span>)}
            <span className="sm:hidden">{fechaDia(serie[0].desde)}</span><span className="sm:hidden">{fechaDia(serie[serie.length - 1].hasta)}</span>
          </div>
          <p className={`flex flex-wrap items-center gap-x-3 text-xs ${secundario}`}>
            <span><span aria-hidden="true" style={{ color: colores.CIE10 }}>●</span> CIE-10</span>
            <span><span aria-hidden="true" style={{ color: colores.DSM5 }}>◆</span> DSM-5</span>
            {activo && <span className="tabular-nums">
              {fechaDia(activo.desde)}{activo.desde !== activo.hasta ? ` – ${fechaDia(activo.hasta)}` : ''}: CIE-10 {activo.cie10} · DSM-5 {activo.dsm5}
            </span>}
          </p>
        </>
      )}
    </TarjetaGrafico>
  );
}

export function GraficosResumen({ data, onDetalle, onFiltrar, onAgrupar }: {
  data: AnaliticaDiagnosticos; onDetalle: (fila: FilaDiagnostico) => void;
  onFiltrar?: (filtros: Partial<FiltrosAnalitica>) => void; onAgrupar: (agrupacion: AgrupacionDiagnostica) => void;
}) {
  const base = data.total.registros;
  return (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-5">
        <div className="min-w-0 lg:col-span-3"><RankingDiagnosticos data={data} onDetalle={onDetalle} /></div>
        <div className="min-w-0 lg:col-span-2">
          <GraficoDistribucion titulo="Por especialidad" base={base} datos={data.especialidades}
            onElegir={onFiltrar && ((especialidad) => onFiltrar({ especialidad }))} />
        </div>
      </div>
      <TendenciaDiagnosticos data={data} onAgrupar={onAgrupar} />
      {(data.especialistas.length > 0 || data.categorias.length > 0) && <div className="grid gap-3 lg:grid-cols-2">
        {data.especialistas.length > 0 && <GraficoDistribucion titulo="Por especialista" base={base} datos={data.especialistas} />}
        {data.categorias.length > 0 && <GraficoDistribucion titulo="Por capítulo CIE-10" base={base} datos={data.categorias} />}
      </div>}
    </div>
  );
}
