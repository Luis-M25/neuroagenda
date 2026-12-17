'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useCarga } from '@/hooks/useCarga';
import { ClipboardList, Download, FileText, Filter } from 'lucide-react';
import { toast } from 'sonner';
import { reportesApi } from '@/lib/api-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import type { RegistroHcFiltros, RegistroHcReporte } from '@/types/reportes';
import { ReportPagination } from './ReportPagination';
import { fieldClass, formatFechaEc } from './reportes.utils';
import { TextoInput } from '@/components/forms/CampoConContador';
import { nombreVisible } from '@/lib/nombres-persona';

type FilterState = Omit<RegistroHcFiltros, 'page' | 'limit' | 'pacienteId'>;

const EMPTY_FILTERS: FilterState = {
  q: '',
  especialidad: '',
  estadoFirma: undefined,
  fechaInicio: '',
  fechaFin: '',
};

export function RegistroHcTab() {
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [limit] = useState(50);
  const consulta = { ...appliedFilters, page, limit };
  // Mientras se busca, la tabla conserva los registros anteriores.
  const { datos, cargando: loading, recargar } = useCarga(JSON.stringify(consulta),
    (senal) => reportesApi.getRegistroHistoriasClinicas(consulta, senal),
    { conservarAnteriores: true, alError: (error) => toast.error(error.message) });
  const items: RegistroHcReporte[] = datos?.items ?? [];
  const total = datos?.total ?? 0;
  const [exporting, setExporting] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const q = filters.q?.trim() ?? '';
  const cambioPendiente = q !== appliedFilters.q;
  const buscando = loading || cambioPendiente;

  useEffect(() => {
    if (!cambioPendiente) return;
    const timer = setTimeout(() => {
      setPage(1);
      setAppliedFilters((prev) => ({ ...prev, q }));
    }, q ? 180 : 0);
    return () => clearTimeout(timer);
  }, [q, cambioPendiente]);

  const filtrar = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters, q });
    recargar();
  };

  const exportar = async () => {
    setExporting(true);
    try {
      await reportesApi.exportarCsv('registro-hc', filters);
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setExporting(false);
    }
  };

  const descargarPdf = async (item: RegistroHcReporte) => {
    setDownloadingId(item.paciente.id);
    try {
      await reportesApi.descargarRegistroHcPacientePdf(
        item.paciente.id,
        item.paciente.numeroIdentificacion,
        appliedFilters,
      );
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <form onSubmit={filtrar}>
        <Card>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-7">
            <div className="xl:col-span-2">
              <label className="mb-1 block text-xs font-medium text-neutral-600">Paciente o identificación</label>
              <TextoInput
                maxLength={120}
                value={filters.q || ''}
                onChange={(event) => setFilters({ ...filters, q: event.target.value })}
                placeholder="Nombre, cédula o pasaporte"
                className={fieldClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-600">Especialidad</label>
              <TextoInput
                maxLength={120}
                value={filters.especialidad || ''}
                onChange={(event) => setFilters({ ...filters, especialidad: event.target.value })}
                placeholder="Todas"
                className={fieldClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-600">Estado HC</label>
              <select
                value={filters.estadoFirma || ''}
                onChange={(event) => setFilters({
                  ...filters,
                  estadoFirma: (event.target.value || undefined) as FilterState['estadoFirma'],
                })}
                className={fieldClass}
              >
                <option value="">Todos</option>
                <option value="FIRMADA">Firmada</option>
                <option value="PENDIENTE">Pendiente</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-600">Desde</label>
              <input type="date" value={filters.fechaInicio || ''} onChange={(event) => setFilters({ ...filters, fechaInicio: event.target.value })} className={fieldClass} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-600">Hasta</label>
              <input type="date" value={filters.fechaFin || ''} onChange={(event) => setFilters({ ...filters, fechaFin: event.target.value })} className={fieldClass} />
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <Button type="submit" icon={<Filter size={14} />}>Filtrar</Button>
              <Button type="button" onClick={exportar} loading={exporting} icon={<Download size={14} />} variant="outline">CSV</Button>
            </div>
          </div>
        </Card>
      </form>

      <p role="status" className="flex min-h-5 items-center gap-2 text-sm text-neutral-600">
        {buscando && <><span aria-hidden="true" className="size-4 rounded-full border-2 border-primary-500 border-t-transparent motion-safe:animate-spin" />Buscando registros…</>}
      </p>
      <Card padding="none">
        <div>
          <table aria-busy={buscando} role="table" className="responsive-list-table w-full text-sm">
            <thead role="rowgroup">
              <tr role="row" className="border-b border-neutral-100 bg-neutral-50/50 text-left">
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Paciente</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Identificación</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Total HC</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Firmadas</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Pendientes</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Última atención</th>
                <th className="px-4 py-3 text-right xl:w-48 text-xs font-semibold uppercase tracking-wider text-neutral-500">PDF</th>
              </tr>
            </thead>
            <tbody role="rowgroup">
              {!buscando && items.length === 0 ? (
                <tr role="row"><td role="cell" data-wide="" colSpan={7} className="p-12"><EmptyState icon={<ClipboardList size={22} />} title="Sin historias clínicas" description="No hay registros que coincidan con los filtros." /></td></tr>
              ) : items.map((item) => (
                <tr role="row" key={item.id} className="border-t border-neutral-50 transition-colors hover:bg-neutral-50/50">
                  <td role="cell" data-label="Paciente" data-wide="" className="px-4 py-3 font-medium text-neutral-900">{nombreVisible(item.paciente)}</td>
                  <td role="cell" data-label="Identificación" className="px-4 py-3 text-neutral-600">{item.paciente.numeroIdentificacion}</td>
                  <td role="cell" data-label="Total HC" className="px-4 py-3 font-medium text-neutral-700">{item.totalHc}</td>
                  <td role="cell" data-label="Firmadas" className="px-4 py-3"><Badge variant="success">{item.firmadas}</Badge></td>
                  <td role="cell" data-label="Pendientes" className="px-4 py-3"><Badge variant={item.pendientes > 0 ? 'warning' : 'neutral'}>{item.pendientes}</Badge></td>
                  <td role="cell" data-label="Última atención" className="px-4 py-3 text-neutral-600">{formatFechaEc(item.ultimaFecha)}</td>
                  <td role="cell" data-wide="" className="px-4 py-3 text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      icon={<FileText size={14} />}
                      loading={downloadingId === item.paciente.id}
                      disabled={buscando}
                      onClick={() => descargarPdf(item)}
                    >
                      Descargar PDF
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ReportPagination page={page} limit={limit} total={total} onPageChange={setPage} disabled={buscando} />
      </Card>
    </div>
  );
}
