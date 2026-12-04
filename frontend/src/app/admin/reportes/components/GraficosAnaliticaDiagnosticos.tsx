import { useState, type ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import type {
  AgrupacionDiagnostica, AnaliticaDiagnosticos, DistribucionDiagnostica, FilaDiagnostico, FiltrosAnalitica,
} from '@/types/diagnosticos-analitica';
import { campoAnalitica, estadoDiagnosticoLabel, fechaDia, firmaLabel, numero, porCiento, proporcion, secundario, sistemaLabel, superficie } from './analitica.utils';

export const sinDiagnosticos = 'No existen diagnósticos para los filtros seleccionados.';
const colores = { CIE10: '#23a5b8', DSM5: '#8b5cf6', DEFINITIVO: '#16a34a', PRESUNTIVO: '#d97706' };
const alternos = ['#23a5b8', '#8b5cf6', '#c47113', '#4f6dac', '#79865b', '#a35d87'];
type Metrica = 'pacientes' | 'registros';
type Barra = DistribucionDiagnostica & { id?: string; detalle?: string; color?: string; accion?: () => void };

export function TarjetaGrafico({ titulo, nota, controles, children }: {
  titulo: string; nota: string; controles?: ReactNode; children: ReactNode;
}) {
  return (
    <Card padding="sm" className={`h-full min-w-0 space-y-3 ${superficie}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{titulo}</h3>
          <p className={`mt-0.5 text-xs ${secundario}`}>{nota}</p>
        </div>
        {controles}
      </div>
      {children}
    </Card>
  );
}

export function VacioGrafico() {
  return <p className={`grid min-h-28 place-items-center rounded-lg border border-dashed border-slate-200 p-4 text-center text-sm dark:border-slate-700 ${secundario}`}>{sinDiagnosticos}</p>;
}

function ControlMetrica({ metrica, onChange }: { metrica: Metrica; onChange: (metrica: Metrica) => void }) {
  return (
    <select aria-label="Métrica" value={metrica} className={cn(campoAnalitica, 'w-auto px-2 text-xs')}
      onChange={(e) => onChange(e.target.value === 'registros' ? 'registros' : 'pacientes')}>
      <option value="pacientes">Pacientes únicos</option><option value="registros">Registros diagnósticos</option>
    </select>
  );
}

export function BarrasHorizontales({ datos, metrica, base, vista = 'estandar' }: {
  datos: Barra[]; metrica: Metrica; base: number; vista?: 'estandar' | 'ranking' | 'en-linea';
}) {
  if (!datos.length) return <VacioGrafico />;
  const escala = vista === 'estandar' ? base : Math.max(...datos.map((fila) => fila[metrica]));
  return (
    <ol className={vista === 'estandar' ? 'space-y-3' : 'space-y-2'}>
      {datos.map(({ id, nombre, pacientes, registros, color, detalle, accion }) => {
        const cantidad = metrica === 'pacientes' ? pacientes : registros;
        const etiqueta = `${nombre}: ${numero.format(cantidad)} ${metrica === 'pacientes' ? 'pacientes únicos' : 'registros'} · ${porCiento(cantidad, base)}`;
        const barra = <span aria-hidden="true" className="block h-1.5 min-w-0 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
          <span className="block h-full rounded-full" style={{ width: `${100 * proporcion(cantidad, escala)}%`, backgroundColor: color ?? colores.CIE10 }} />
        </span>;
        const cuerpo = vista === 'en-linea' ? (
          <span className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto] items-center gap-2 text-xs sm:gap-3">
            <span className="break-words">{nombre}</span>{barra}
            <span className={`min-w-[3ch] text-right tabular-nums ${secundario}`}>{numero.format(cantidad)}</span>
          </span>
        ) : (
          <>
            <span className={`mb-1 flex flex-wrap items-baseline justify-between gap-x-2 ${vista === 'ranking' ? 'text-xs' : 'text-sm'}`}>
              <span className="min-w-0 break-words font-medium">{detalle &&
                <span className={`${vista === 'ranking' ? 'mr-1.5 font-semibold' : 'block font-mono text-xs'} ${secundario}`}>
                  {detalle}{vista === 'ranking' ? ' ·' : ''}
                </span>}{nombre}</span>
              <span className={`whitespace-nowrap tabular-nums ${secundario}`}>
                {numero.format(cantidad)}{vista === 'ranking' ? (metrica === 'pacientes' ? ' pacientes' : ' registros') : ''}
                {' · '}{porCiento(cantidad, base)}
              </span>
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

export function RankingDiagnosticos({ data, onDetalle }: { data: AnaliticaDiagnosticos; onDetalle: (fila: FilaDiagnostico) => void }) {
  const [top, setTop] = useState(5);
  const [metrica, setMetrica] = useState<Metrica>('pacientes');
  const filas = [...data.diagnosticos].sort((a, b) => b[metrica] - a[metrica] || a.id.localeCompare(b.id)).slice(0, top);
  return (
    <TarjetaGrafico titulo="Diagnósticos más frecuentes"
      nota={metrica === 'pacientes' ? 'Pacientes únicos por diagnóstico · barras relativas al mayor valor' : 'Registros por diagnóstico · barras relativas al mayor valor'}
      controles={<div className="flex flex-wrap gap-2">
        <select aria-label="Cantidad del ranking" className={cn(campoAnalitica, 'w-auto px-2 text-xs')} value={top} onChange={(event) => setTop(Number(event.target.value))}>
          {[5, 10, 20].map((limite) => <option key={limite} value={limite}>Top {limite}</option>)}
        </select>
        <ControlMetrica metrica={metrica} onChange={setMetrica} />
      </div>}>
      <BarrasHorizontales vista="ranking" metrica={metrica} base={metrica === 'pacientes' ? data.basePacientes : data.total.registros}
        datos={filas.map((fila) => ({
          ...fila, detalle: `${sistemaLabel(fila.sistema)} · ${fila.codigo}`, color: colores[fila.sistema], accion: () => onDetalle(fila),
        }))} />
      {filas.length > 0 && <p className={`text-xs ${secundario}`}>{metrica === 'pacientes' ? '% sobre pacientes de la base general' : '% sobre registros filtrados'}</p>}
    </TarjetaGrafico>
  );
}

export function GraficoDistribucion({ titulo, datos, data, onElegir, compacto = false }: {
  titulo: string; datos: DistribucionDiagnostica[]; data: AnaliticaDiagnosticos; onElegir?: (nombre: string) => void; compacto?: boolean;
}) {
  const [metrica, setMetrica] = useState<Metrica>('registros');
  const filas = [...datos].sort((a, b) => b[metrica] - a[metrica] || a.nombre.localeCompare(b.nombre, 'es'));
  return (
    <TarjetaGrafico titulo={titulo}
      nota={compacto ? `${metrica === 'pacientes' ? 'Pacientes únicos' : 'Registros'} · barras relativas al mayor valor`
        : metrica === 'pacientes' ? 'Pacientes únicos del resultado; los grupos pueden solaparse' : 'Registros del resultado filtrado'}
      controles={<ControlMetrica metrica={metrica} onChange={setMetrica} />}>
      <BarrasHorizontales vista={compacto ? 'en-linea' : 'estandar'} metrica={metrica} base={data.total[metrica]}
        datos={filas.map((fila) => ({ ...fila, accion: onElegir && (() => onElegir(fila.nombre)) }))} />
    </TarjetaGrafico>
  );
}

export function DonutDiagnosticos({ titulo, nota, datos, metrica = 'registros', etiqueta = (valor) => valor, onElegir, apilado = false }: {
  titulo: string; nota: string; datos: DistribucionDiagnostica[]; metrica?: Metrica;
  etiqueta?: (nombre: string) => string; onElegir?: (nombre: string) => void; apilado?: boolean;
}) {
  const total = datos.reduce((suma, fila) => suma + fila[metrica], 0);
  let desplazamiento = 0;
  const segmentos = datos.map((fila, pos) => {
    const inicio = desplazamiento;
    desplazamiento += 100 * proporcion(fila[metrica], total);
    const color = colores[fila.nombre as keyof typeof colores] ?? alternos[pos % alternos.length];
    return { ...fila, inicio, fin: desplazamiento, color };
  });
  const visibles = segmentos.filter((fila) => fila[metrica] > 0);
  return (
    <TarjetaGrafico titulo={titulo} nota={nota}>
      {total ? (
        <>
          <div className={apilado ? 'flex h-4 overflow-hidden rounded-md' : 'relative mx-auto grid h-[104px] w-[104px] place-items-center sm:h-[116px] sm:w-[116px]'} role="img"
            aria-label={`${titulo}: ${numero.format(total)} ${metrica === 'pacientes' ? 'pacientes únicos' : 'registros'}`}
            title={segmentos.map((fila) => `${etiqueta(fila.nombre)}: ${fila[metrica]}`).join(' · ')}>
            {apilado ? visibles.map((fila) => <span key={fila.nombre} style={{ flex: fila[metrica], backgroundColor: fila.color }} />) : <>
              <div className="absolute inset-0 rounded-full" style={{
              backgroundColor: visibles.length === 1 ? visibles[0].color : undefined,
              backgroundImage: visibles.length > 1
                ? `conic-gradient(${visibles.map(({ inicio, fin, color }) => `${color} ${inicio}% ${fin}%`).join(',')})` : undefined,
              }} />
              <div className="absolute inset-4 grid content-center justify-items-center rounded-full bg-white dark:bg-slate-900">
                <strong className="text-2xl font-bold leading-tight tabular-nums">{numero.format(total)}</strong>
                <span className={`text-xs ${secundario}`}>{metrica === 'pacientes' ? 'Pacientes únicos' : 'Registros'}</span>
              </div>
            </>}
          </div>
          <ul className="space-y-1">
            {segmentos.map((fila) => {
              const etiquetaFila = `${etiqueta(fila.nombre)}: ${numero.format(fila[metrica])} · ${porCiento(fila[metrica], total)}`;
              const contenido = <span className="flex w-full items-center gap-2 text-xs">
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: fila.color }} />
                <span className="grow break-words">{etiqueta(fila.nombre)}</span>
                <span className={`shrink-0 text-right tabular-nums ${secundario}`}>{numero.format(fila[metrica])} · {porCiento(fila[metrica], total)}</span>
              </span>;
              return <li key={fila.nombre} className="py-0.5" title={etiquetaFila}>
                {onElegir && fila[metrica] > 0
                  ? <button type="button" className="w-full rounded text-left hover:underline focus-visible:ring-2 focus-visible:ring-primary-500"
                    aria-label={`Filtrar por ${etiquetaFila}`} onClick={() => onElegir(fila.nombre)}>{contenido}</button>
                  : contenido}
              </li>;
            })}
          </ul>
        </>
      ) : <VacioGrafico />}
    </TarjetaGrafico>
  );
}

export function TendenciaDiagnosticos({ data, onAgrupar }: { data: AnaliticaDiagnosticos; onAgrupar: (agrupacion: AgrupacionDiagnostica) => void }) {
  const [posicion, setPosicion] = useState<number>();
  const serie = data.tendencia;
  const paso = Math.max(1, Math.ceil(Math.max(0, ...serie.map(({ cie10, dsm5 }) => Math.max(cie10, dsm5))) / 4));
  const tope = paso * 4;
  const x = (indice: number) => serie.length === 1 ? 382 : 44 + (676 * indice / Math.max(1, serie.length - 1));
  const y = (valor: number) => 167 - valor * 139 / tope;
  const activo = posicion === undefined ? undefined : serie[posicion];
  const etiquetas = serie.filter((_, index) => index % Math.max(1, Math.ceil(serie.length / 5)) === 0);
  const dias = serie.length ? (Date.parse(serie[serie.length - 1].hasta) - Date.parse(serie[0].desde)) / 86_400_000 + 1 : 0;
  return (
    <TarjetaGrafico titulo="Evolución de diagnósticos" nota="Registros por intervalo en horario de Ecuador"
      controles={<select aria-label="Agrupar evolución por" className={cn(campoAnalitica, 'w-auto px-2 text-xs')} value={data.agrupacion}
        onChange={(event) => { setPosicion(undefined); onAgrupar(event.target.value as AgrupacionDiagnostica); }}>
        <option value="dia" disabled={dias > 2000}>Día</option>
        <option value="semana" disabled={dias > 13_994}>Semana</option>
        <option value="mes" disabled={dias > 60_000}>Mes</option>
        <option value="anio">Año</option>
      </select>}>
      {!data.total.registros ? <VacioGrafico /> : (
        <>
          <svg role="img" aria-label="Evolución temporal de registros CIE-10 y DSM-5" viewBox="0 0 740 180" className="w-full"
            onPointerLeave={() => setPosicion(undefined)} onPointerMove={(event) => {
              const caja = event.currentTarget.getBoundingClientRect();
              const coordenada = (event.clientX - caja.left) * 740 / caja.width;
              setPosicion(Math.min(serie.length - 1, Math.max(0, Math.round((coordenada - 44) / 676 * (serie.length - 1)))));
            }}>
            <title>Registros clínicos por período</title>
            {[0, 1, 2, 3, 4].map((nivel) => (
              <g key={nivel}>
                <line x1="44" x2="720" y1={y(nivel * paso)} y2={y(nivel * paso)} className="stroke-slate-200 dark:stroke-slate-700" />
                <text x="36" y={y(nivel * paso) + 4} textAnchor="end" className="fill-slate-600 text-[12px] dark:fill-slate-300">{numero.format(nivel * paso)}</text>
              </g>
            ))}
            {(['cie10', 'dsm5'] as const).map((campo) => (
              <g key={campo} stroke={campo === 'cie10' ? colores.CIE10 : colores.DSM5} fill="none">
                <polyline strokeWidth="2.5" strokeDasharray={campo === 'dsm5' ? '5 3' : undefined}
                  points={serie.map((fila, indice) => `${x(indice)},${y(fila[campo])}`).join(' ')} />
                {serie.length <= 24 && serie.map((fila, indice) => (
                  <circle key={fila.desde} cx={x(indice)} cy={y(fila[campo])} r="2.5" />
                ))}
              </g>
            ))}
            {activo && posicion !== undefined && <line x1={x(posicion)} x2={x(posicion)} y1="28" y2="167" className="stroke-slate-500" strokeDasharray="3 4" />}
          </svg>
          <div className={`flex justify-between gap-1 pl-[6%] text-xs tabular-nums ${secundario}`}>
            {etiquetas.map(({ desde }) => <span key={desde} className="hidden sm:inline">{fechaDia(desde)}</span>)}
            <span className="sm:hidden">{fechaDia(serie[0].desde)}</span><span className="sm:hidden">{fechaDia(serie[serie.length - 1].hasta)}</span>
          </div>
          <div className={`flex flex-wrap items-center justify-between gap-2 text-sm ${secundario}`}>
            <span><span aria-hidden="true" className="text-primary-800 dark:text-primary-200">●</span> CIE-10 · <span aria-hidden="true" className="text-violet-600 dark:text-violet-300">◆</span> DSM-5</span>
            <label className="flex items-center gap-2">Explorar intervalo
              <input type="range" className="w-24 accent-primary-800" min={0} max={Math.max(0, serie.length - 1)} value={posicion ?? 0}
                aria-valuetext={fechaDia(serie[posicion ?? 0].desde)} onFocus={() => setPosicion((actual) => actual ?? 0)}
                onChange={(event) => setPosicion(Number(event.target.value))} />
            </label>
          </div>
          <p className={`min-h-6 rounded-md bg-slate-50 px-3 py-1.5 text-sm dark:bg-slate-800 ${secundario}`}>
            {activo ? `${fechaDia(activo.desde)}${activo.desde !== activo.hasta ? ` – ${fechaDia(activo.hasta)}` : ''} · CIE-10: ${activo.cie10} · DSM-5: ${activo.dsm5} · Total: ${activo.cie10 + activo.dsm5}`
              : 'Señala un punto o usa el control de intervalo para consultar sus valores.'}
          </p>
        </>
      )}
    </TarjetaGrafico>
  );
}

export function GraficosPrincipales({ data, onDetalle, onFiltrar, onAgrupar }: {
  data: AnaliticaDiagnosticos; onDetalle: (fila: FilaDiagnostico) => void;
  onFiltrar?: (filtros: Partial<FiltrosAnalitica>) => void; onAgrupar: (agrupacion: AgrupacionDiagnostica) => void;
}) {
  const sistemas = Object.keys(colores).slice(0, 2).map((nombre) =>
    data.sistemas.find((fila) => fila.nombre === nombre) ?? { nombre, registros: 0, pacientes: 0 });
  sistemas.push(...data.sistemas.filter(({ nombre }) => nombre !== 'CIE10' && nombre !== 'DSM5'));
  return (
    <div className="space-y-3">
      <div className="grid gap-3 lg:grid-cols-3">
        <div className="min-w-0 lg:col-span-2"><RankingDiagnosticos data={data} onDetalle={onDetalle} /></div>
        <DonutDiagnosticos titulo="Sistema diagnóstico" nota="Distribución de registros" datos={sistemas} etiqueta={sistemaLabel}
          onElegir={onFiltrar && ((sistemaFiltro) => {
            if (sistemaFiltro === 'CIE10' || sistemaFiltro === 'DSM5') onFiltrar({ sistemaFiltro });
          })} />
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <GraficoDistribucion compacto titulo="Diagnósticos por especialidad" data={data} datos={data.especialidades} onElegir={onFiltrar && ((especialidad) => onFiltrar({ especialidad }))} />
        <DonutDiagnosticos apilado titulo="Estado del diagnóstico" nota="Un estado por registro" datos={data.estados} etiqueta={estadoDiagnosticoLabel}
          onElegir={onFiltrar && ((estado) => { if (estado === 'DEFINITIVO' || estado === 'PRESUNTIVO') onFiltrar({ estado }); })} />
      </div>
      <TendenciaDiagnosticos data={data} onAgrupar={onAgrupar} />
    </div>
  );
}

export function GraficosClinicos({ data, onDetalle }: { data: AnaliticaDiagnosticos; onDetalle: (fila: FilaDiagnostico) => void }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {(['CIE10', 'DSM5'] as const).map((sistema) => (
        <TarjetaGrafico key={sistema} titulo={`Diagnósticos ${sistemaLabel(sistema)}`} nota="Registros frente al total filtrado · 10 más frecuentes">
          <BarrasHorizontales metrica="registros" base={data.total.registros} datos={data.diagnosticos
            .filter((item) => item.sistema === sistema).sort((a, b) => b.registros - a.registros).slice(0, 10)
            .map((fila) => ({ ...fila, detalle: fila.codigo, color: colores[sistema], accion: () => onDetalle(fila) }))} />
        </TarjetaGrafico>
      ))}
      <GraficoDistribucion titulo="Categorías CIE-10 del catálogo" data={data} datos={data.categorias} />
      <GraficoDistribucion titulo="Diagnósticos por especialista" data={data} datos={data.especialistas} />
      <DonutDiagnosticos titulo="Firma de la historia clínica" nota="Estado de firma por registro diagnóstico" datos={data.firmas} etiqueta={firmaLabel} />
      <TarjetaGrafico titulo="Familias DSM-5" nota="Clasificación del catálogo">
        <p className={`text-sm ${secundario}`}>El catálogo cargado contiene códigos y nombres, sin familias diagnósticas verificables.</p>
      </TarjetaGrafico>
    </div>
  );
}
