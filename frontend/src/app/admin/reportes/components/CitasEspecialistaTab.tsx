'use client';

import { useMemo, useState } from 'react';
import { useCarga } from '@/hooks/useCarga';
import { Download, Filter } from 'lucide-react';
import { toast } from 'sonner';
import { reportesApi } from '@/lib/api-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import type { CitasPorEspecialistaReporte } from '@/types/reportes';
import { fieldClass } from './reportes.utils';

const SIN_ITEMS: CitasPorEspecialistaReporte[] = [];

export function CitasEspecialistaTab() {
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  // La consulta usa las fechas vigentes al pulsar «Filtrar»; la primera carga va sin filtros.
  const [aplicados, setAplicados] = useState({ fechaInicio: '', fechaFin: '' });
  const { datos, cargando: loading, recargar } = useCarga(JSON.stringify(aplicados), () => reportesApi.getCitasPorEspecialista({
    ...(aplicados.fechaInicio ? { fechaInicio: aplicados.fechaInicio } : {}),
    ...(aplicados.fechaFin ? { fechaFin: aplicados.fechaFin } : {}),
  }), { conservarAnteriores: true, alError: (error) => toast.error(error.message) });
  const items = datos ?? SIN_ITEMS;
  const [exporting, setExporting] = useState(false);
  const maxCitas = useMemo(() => Math.max(...items.map((item) => item.total), 1), [items]);

  const filtrar = () => {
    setAplicados({ fechaInicio, fechaFin });
    recargar();
  };

  const exportar = async () => {
    setExporting(true);
    try {
      await reportesApi.exportarCsv('citas-por-especialista', { fechaInicio, fechaFin });
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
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

      <Card>
        {loading ? (
          <div className="flex justify-center py-8"><div className="h-6 w-6 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" /></div>
        ) : items.length === 0 ? (
          <EmptyState title="Sin datos disponibles" />
        ) : (
          <>
            <h3 className="mb-4 font-semibold text-neutral-900">Citas por especialista</h3>
            <div className="space-y-3">
              {items.map((item) => (
                <div key={item.especialistaId}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-medium text-neutral-700">{item.especialista}</span>
                    <span className="text-neutral-500">{item.total} citas</span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-neutral-100">
                    <div className="h-3 rounded-full bg-primary-500 transition-all duration-500" style={{ width: `${(item.total / maxCitas) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6">
              <table role="table" className="responsive-list-table w-full text-sm">
                <thead role="rowgroup">
                  <tr role="row" className="border-b border-neutral-100 bg-neutral-50/50 text-left">
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Especialista</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Especialidad</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Total</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Pendientes</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Atendidas</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Canceladas</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">No asistió</th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {items.map((item) => (
                    <tr role="row" key={item.especialistaId} className="border-t border-neutral-50 transition-colors hover:bg-neutral-50/50">
                      <td role="cell" data-label="Especialista" data-wide="" className="px-4 py-3 font-medium text-neutral-900">{item.especialista}</td>
                      <td role="cell" data-label="Especialidad" data-wide="" className="px-4 py-3 text-neutral-600">{item.especialidad}</td>
                      <td role="cell" data-label="Total" className="px-4 py-3 font-bold text-primary-600">{item.total}</td>
                      <td role="cell" data-label="Pendientes" className="px-4 py-3"><Badge variant="warning">{item.pendientes}</Badge></td>
                      <td role="cell" data-label="Atendidas" className="px-4 py-3"><Badge variant="success">{item.atendidas}</Badge></td>
                      <td role="cell" data-label="Canceladas" className="px-4 py-3"><Badge variant="danger">{item.canceladas}</Badge></td>
                      <td role="cell" data-label="No asistió" className="px-4 py-3"><Badge variant="danger">{item.noAsistieron}</Badge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
