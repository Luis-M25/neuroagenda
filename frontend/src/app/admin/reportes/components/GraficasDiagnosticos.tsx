import { Card } from '@/components/ui/card';
import type { CodigoDiagnosticoReporte, FiltrosDiagnosticosReporte, ResumenDiagnosticosReporte } from '@/types/reportes';
import { estadoLabel } from './reportes.utils';

const sistemas = { CIE10: 'CIE-10', DSM5: 'DSM-5' };
export const porcentajeEc = new Intl.NumberFormat('es-EC', { style: 'percent', maximumFractionDigits: 2 });

export function etiquetaDiagnostico(diagnostico: CodigoDiagnosticoReporte) {
  const codigo = `${sistemas[diagnostico.sistema]} · ${diagnostico.codigo}`;
  return diagnostico.nombre ? `${codigo} — ${diagnostico.nombre}` : codigo;
}

type Fila = { nombre: string; pacientes: number; filtrar?: () => void };

export function GraficasDiagnosticos({ resumen, periodo, onFiltrar }: {
  resumen: ResumenDiagnosticosReporte;
  periodo: string;
  onFiltrar?: (cambio: Partial<FiltrosDiagnosticosReporte>) => void;
}) {
  const { totalPeriodo, totalCoincidencias, diagnosticos, especialidades, estados } = resumen;
  const maxDiagnosticos = 8;
  return (
    <Card className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-neutral-900">Resumen del período</h3>
        <p role="status" className="text-sm text-neutral-700">
          {periodo} · <strong>{totalCoincidencias} de {totalPeriodo}</strong> pacientes de la base
          {totalPeriodo > 0 && ` · ${porcentajeEc.format(totalCoincidencias / totalPeriodo)}`}
        </p>
      </div>
      {totalCoincidencias > 0 ? (
        <>
          <p className="text-xs text-neutral-600">
            La base incluye los filtros generales, sin limitarse al código seleccionado.
            Cada barra muestra pacientes únicos y su porcentaje de esa base. Un paciente puede aparecer en varias barras.
          </p>
          <div className="grid gap-4 xl:grid-cols-2">
            <Grafica title={diagnosticos.length > maxDiagnosticos ? '8 diagnósticos más frecuentes' : 'Por diagnóstico'}
              total={totalPeriodo}
              filas={diagnosticos.slice(0, maxDiagnosticos).map((item) => ({
                nombre: etiquetaDiagnostico(item), pacientes: item.pacientes,
                filtrar: onFiltrar && (() => onFiltrar({ sistema: item.sistema, codigo: item.codigo })),
              }))} />
            <div className="space-y-4">
              <Grafica title="Por especialidad" total={totalPeriodo} filas={especialidades.map((item) => ({
                ...item, filtrar: onFiltrar && (() => onFiltrar({ especialidad: item.nombre })),
              }))} />
              <Grafica title="Por estado del diagnóstico" total={totalPeriodo}
                filas={estados.map((item) => {
                  const estado = item.nombre;
                  return {
                    ...item, nombre: estadoLabel(estado),
                    filtrar: onFiltrar && (estado === 'PRESUNTIVO' || estado === 'DEFINITIVO')
                      ? () => onFiltrar({ estado }) : undefined,
                  };
                })} />
            </div>
          </div>
        </>
      ) : <p className="text-sm text-neutral-600">No hay pacientes que coincidan con los filtros.</p>}
    </Card>
  );
}

function Grafica({ title, total, filas }: {
  title: string;
  total: number;
  filas: Fila[];
}) {
  return (
    <div className="min-w-0 rounded-lg border border-neutral-200 px-4 py-3">
      <h4 className="mb-3 text-sm font-semibold text-neutral-900">{title}</h4>
      {filas.length ? (
        <ul className="space-y-3" aria-label={title}>
          {filas.map(({ nombre, pacientes, filtrar }) => {
            const proporcion = pacientes / total;
            const etiqueta = (
              <span className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                <span className="min-w-0 break-words">{nombre}</span>
                <span className="whitespace-nowrap tabular-nums text-neutral-700">{pacientes} · {porcentajeEc.format(proporcion)}</span>
              </span>
            );
            return (
              <li key={nombre} className="space-y-1">
                {filtrar ? (
                  <button type="button" aria-label={`Ver pacientes: ${nombre} · ${pacientes} · ${porcentajeEc.format(proporcion)}`}
                    className="block min-h-6 w-full rounded text-left text-primary-700 hover:underline focus-visible:outline-primary-600"
                    onClick={filtrar}>{etiqueta}</button>
                ) : etiqueta}
                <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-neutral-100">
                  <div className="h-full rounded-full bg-primary-600" style={{ width: `${proporcion * 100}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      ) : <p className="text-sm text-neutral-600">Sin datos para esta gráfica.</p>}
    </div>
  );
}
