'use client';

import { useEffect, useState } from 'react';
import { useCarga } from '@/hooks/useCarga';
import { AlertTriangle, Download, Filter } from 'lucide-react';
import { toast } from 'sonner';
import { reportesApi, especialistasApi } from '@/lib/api-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import type { ReporteNoAsistidos } from '@/types/reportes';
import { fieldClass, formatFechaEc } from './reportes.utils';
import { nombreVisible } from '@/lib/nombres-persona';

export function InasistenciasTab() {
  const [especialidades, setEspecialidades] = useState<string[]>([]);
  const [especialidad, setEspecialidad] = useState('');
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  // La consulta usa los filtros vigentes al pulsar «Filtrar»; la primera carga va sin filtros.
  const [aplicados, setAplicados] = useState({ especialidad: '', fechaInicio: '', fechaFin: '' });
  const { datos, cargando: loading, recargar } = useCarga(JSON.stringify(aplicados), () => reportesApi.getNoAsistidos({
    ...(aplicados.especialidad ? { especialidad: aplicados.especialidad } : {}),
    ...(aplicados.fechaInicio ? { fechaInicio: aplicados.fechaInicio } : {}),
    ...(aplicados.fechaFin ? { fechaFin: aplicados.fechaFin } : {}),
  }), { conservarAnteriores: true, alError: (error) => toast.error(error.message) });
  const items: ReporteNoAsistidos[] = datos ?? [];
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    especialistasApi.getEspecialidades()
      .then(setEspecialidades)
      .catch((error) => console.error('Error cargando especialidades:', error));
  }, []);

  const filtrar = () => {
    setAplicados({ especialidad, fechaInicio, fechaFin });
    recargar();
  };

  const exportar = async () => {
    setExporting(true);
    try {
      await reportesApi.exportarCsv('no-asistidos', {
        especialidad,
        fechaInicio,
        fechaFin,
      });
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-600">Especialidad</label>
            <select value={especialidad} onChange={(event) => setEspecialidad(event.target.value)} className={fieldClass}>
              <option value="">Todas</option>
              {especialidades.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-600">Desde</label>
            <input type="date" value={fechaInicio} onChange={(event) => setFechaInicio(event.target.value)} className={fieldClass} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-neutral-600">Hasta</label>
            <input type="date" value={fechaFin} onChange={(event) => setFechaFin(event.target.value)} className={fieldClass} />
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <Button onClick={filtrar} loading={loading} icon={<Filter size={14} />}>Filtrar</Button>
            <Button onClick={exportar} loading={exporting} icon={<Download size={14} />} variant="outline">CSV</Button>
          </div>
        </div>
      </Card>

      <Card padding="none">
        <div>
          <table role="table" className="responsive-list-table w-full text-sm">
            <thead role="rowgroup">
              <tr role="row" className="border-b border-neutral-100 bg-neutral-50/50 text-left">
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Paciente</th>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Identificación</th>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Especialidad</th>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Total</th>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Severidad</th>
                <th className="px-5 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Última</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {loading ? (
                <tr role="row"><td role="cell" data-wide="" colSpan={6} className="p-8 text-center"><div className="mx-auto h-6 w-6 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" /></td></tr>
              ) : items.length === 0 ? (
                <tr role="row"><td role="cell" data-wide="" colSpan={6} className="p-12"><EmptyState icon={<AlertTriangle size={20} />} title="Sin inasistencias" /></td></tr>
              ) : items.map((item) => {
                const count = item.total;
                const severity = count <= 1 ? 'Baja' : count <= 3 ? 'Media' : count <= 5 ? 'Alta' : 'Crítica';
                const variant = count <= 1 ? 'info' : count <= 3 ? 'warning' : 'danger';
                return (
                  <tr role="row" key={`${item.paciente.id}-${item.especialidad}`} className="border-t border-neutral-50 transition-colors hover:bg-neutral-50/50">
                    <td role="cell" data-label="Paciente" data-wide="" className="px-5 py-4 font-medium text-neutral-900">{nombreVisible(item.paciente)}</td>
                    <td role="cell" data-label="Identificación" className="px-5 py-4 text-neutral-600">{item.paciente.numeroIdentificacion}</td>
                    <td role="cell" data-label="Especialidad" className="px-5 py-4 text-neutral-600">{item.especialidad}</td>
                    <td role="cell" data-label="Total" className="px-5 py-4"><Badge variant={variant}>{count}</Badge></td>
                    <td role="cell" data-label="Severidad" className="px-5 py-4"><Badge variant={variant}>{severity}</Badge></td>
                    <td role="cell" data-label="Última" className="px-5 py-4 text-xs text-neutral-500">{formatFechaEc(item.ultimaInasistencia)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
