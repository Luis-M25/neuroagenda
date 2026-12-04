import { Card } from '@/components/ui/card';
import type { CodigoDiagnosticoReporte, ResumenDiagnosticosReporte } from '@/types/reportes';
import { estadoLabel } from './reportes.utils';

const sistemas = { CIE10: 'CIE-10', DSM5: 'DSM-5' };
export const porcentajeEc = new Intl.NumberFormat('es-EC', { style: 'percent', maximumFractionDigits: 2 });

export function etiquetaDiagnostico(diagnostico: CodigoDiagnosticoReporte) {
  const codigo = `${sistemas[diagnostico.sistema]} · ${diagnostico.codigo}`;
  return diagnostico.nombre ? `${codigo} — ${diagnostico.nombre}` : codigo;
}

export function GraficasDiagnosticos({ resumen, periodo }: { resumen: ResumenDiagnosticosReporte; periodo: string }) {
  const { totalPeriodo, diagnosticos, especialidades, estados } = resumen;
  const maxDiagnosticos = 8;
  return (
    <Card className="space-y-4">
      <div>
        <h3 className="text-base font-semibold text-neutral-900">Resumen del período</h3>
        <p role="status" className="text-sm text-neutral-700">
          {periodo} · <strong>{totalPeriodo}</strong> pacientes con diagnósticos activos registrados
        </p>
      </div>
      {totalPeriodo > 0 ? (
        <>
          <p className="text-xs text-neutral-600">
            Cada barra muestra pacientes únicos y su porcentaje del total del período. Un paciente puede aparecer en varias barras.
          </p>
          <div className="grid gap-4 xl:grid-cols-2">
            <Grafica title={diagnosticos.length > maxDiagnosticos ? '8 diagnósticos más frecuentes' : 'Por diagnóstico'}
              total={totalPeriodo}
              filas={diagnosticos.slice(0, maxDiagnosticos).map((item) => ({ nombre: etiquetaDiagnostico(item), pacientes: item.pacientes }))} />
            <div className="space-y-4">
              <Grafica title="Por especialidad" total={totalPeriodo} filas={especialidades} />
              <Grafica title="Por estado del diagnóstico" total={totalPeriodo}
                filas={estados.map((item) => ({ ...item, nombre: estadoLabel(item.nombre) }))} />
            </div>
          </div>
        </>
      ) : <p className="text-sm text-neutral-600">No hay diagnósticos activos en estas fechas.</p>}
    </Card>
  );
}

function Grafica({ title, total, filas }: {
  title: string;
  total: number;
  filas: Array<{ nombre: string; pacientes: number }>;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-neutral-200 px-4 py-3">
      <h4 className="mb-3 text-sm font-semibold text-neutral-900">{title}</h4>
      {filas.length ? (
        <ul className="space-y-3" aria-label={title}>
          {filas.map(({ nombre, pacientes }) => {
            const proporcion = pacientes / total;
            return (
              <li key={nombre} className="space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                  <span className="min-w-0 break-words text-neutral-800">{nombre}</span>
                  <span className="whitespace-nowrap tabular-nums text-neutral-700">{pacientes} · {porcentajeEc.format(proporcion)}</span>
                </div>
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
