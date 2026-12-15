import { Card } from '@/components/ui/card';
import type { AnaliticaDiagnosticos, FiltrosAnalitica } from '@/types/diagnosticos-analitica';
import { colores } from './GraficosAnaliticaDiagnosticos';
import { numero, porCiento, secundario, superficie } from './analitica.utils';

type Segmento = { id: string; nombre: string; valor: number; color: string; filtro: Partial<FiltrosAnalitica> };

function Kpi({ titulo, valor, detalle }: { titulo: string; valor: number; detalle: string }) {
  return (
    <Card padding="sm" className={superficie}>
      <h3 className={`text-xs font-medium ${secundario}`}>{titulo}</h3>
      <p className="mt-0.5 text-3xl font-bold leading-tight tracking-tight tabular-nums">{numero.format(valor)}</p>
      <p className={`mt-0.5 text-xs ${secundario}`}>{detalle}</p>
    </Card>
  );
}

/** Reparto de los registros en dos categorías; cada leyenda aplica el filtro correspondiente. */
function KpiReparto({ titulo, segmentos, onFiltrar }: {
  titulo: string; segmentos: Segmento[]; onFiltrar?: (filtro: Partial<FiltrosAnalitica>) => void;
}) {
  const total = segmentos.reduce((suma, { valor }) => suma + valor, 0);
  return (
    <Card padding="sm" className={`space-y-2 ${superficie}`}>
      <h3 className={`text-xs font-medium ${secundario}`}>{titulo}</h3>
      <div role="img" aria-label={`${titulo}: ${segmentos.map(({ nombre, valor }) => `${nombre} ${valor}`).join(', ')}`}
        className="flex h-2.5 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-700">
        {segmentos.filter(({ valor }) => valor > 0).map(({ id, valor, color }) => <span key={id} style={{ flex: valor, backgroundColor: color }} />)}
      </div>
      <ul className="space-y-0.5">
        {segmentos.map(({ id, nombre, valor, color, filtro }) => {
          const contenido = <span className="flex w-full items-center gap-2 text-xs">
            <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
            <span className="grow">{nombre}</span>
            <span className="font-semibold tabular-nums">{numero.format(valor)}</span>
            <span className={`w-12 text-right tabular-nums ${secundario}`}>{porCiento(valor, total)}</span>
          </span>;
          return <li key={id}>{onFiltrar && valor > 0
            ? <button type="button" aria-label={`Filtrar por ${nombre}`} onClick={() => onFiltrar(filtro)}
              className="w-full rounded text-left hover:underline focus-visible:ring-2 focus-visible:ring-primary-500">{contenido}</button>
            : contenido}</li>;
        })}
      </ul>
    </Card>
  );
}

export function KpisDiagnosticos({ data, onFiltrar }: {
  data: AnaliticaDiagnosticos; onFiltrar?: (filtro: Partial<FiltrosAnalitica>) => void;
}) {
  const { total } = data;
  const sistema = (nombre: string) => data.sistemas.find((fila) => fila.nombre === nombre)?.registros ?? 0;
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi titulo="Pacientes diagnosticados" valor={total.pacientes}
        detalle={total.pacientes === data.basePacientes ? 'Pacientes únicos' : `${porCiento(total.pacientes, data.basePacientes)} de ${numero.format(data.basePacientes)} pacientes`} />
      <Kpi titulo="Diagnósticos registrados" valor={total.registros}
        detalle={total.pacientes ? `${numero.format(total.registros / total.pacientes)} por paciente` : 'Sin registros'} />
      <KpiReparto titulo="Estado" onFiltrar={onFiltrar} segmentos={[
        { id: 'DEFINITIVO', nombre: 'Definitivos', valor: total.confirmados, color: colores.DEFINITIVO, filtro: { estado: 'DEFINITIVO' } },
        { id: 'PRESUNTIVO', nombre: 'Presuntivos', valor: total.presuntivos, color: colores.PRESUNTIVO, filtro: { estado: 'PRESUNTIVO' } },
      ]} />
      <KpiReparto titulo="Sistema" onFiltrar={onFiltrar} segmentos={[
        { id: 'CIE10', nombre: 'CIE-10', valor: sistema('CIE10'), color: colores.CIE10, filtro: { sistemaFiltro: 'CIE10' } },
        { id: 'DSM5', nombre: 'DSM-5', valor: sistema('DSM5'), color: colores.DSM5, filtro: { sistemaFiltro: 'DSM5' } },
      ]} />
    </div>
  );
}
