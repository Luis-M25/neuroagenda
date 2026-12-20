'use client';

import { FormEvent, useEffect, useState } from 'react';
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
  const [items, setItems] = useState<RegistroHcReporte[]>([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(50);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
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

  useEffect(() => {
    if (cambioPendiente) return;
    const controller = new AbortController();
    setLoading(true);
    reportesApi.getRegistroHistoriasClinicas({ ...appliedFilters, page, limit }, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setItems(data.items);
        setTotal(data.total);
      })
      .catch((error) => { if (!controller.signal.aborted) toast.error(error.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [appliedFilters, page, limit, cambioPendiente]);

  const filtrar = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters, q });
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
            <div className="flex items-end gap-2">
              <Button type="submit" icon={<Filter size={14} />} size="sm">Filtrar</Button>
              <Button type="button" onClick={exportar} loading={exporting} icon={<Download size={14} />} variant="outline" size="sm">CSV</Button>
            </div>
          </div>
        </Card>
      </form>

      <p role="status" className="flex min-h-5 items-center gap-2 text-sm text-neutral-600">
        {buscando && <><span aria-hidden="true" className="size-4 rounded-full border-2 border-primary-500 border-t-transparent motion-safe:animate-spin" />Buscando registros…</>}
      </p>
      <Card padding="none">
        <div className="overflow-x-auto">
          <table aria-busy={buscando} className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-100 bg-neutral-50/50 text-left">
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Paciente</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Identificación</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Total HC</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Firmadas</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Pendientes</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Última atención</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-neutral-500">PDF</th>
              </tr>
            </thead>
            <tbody>
              {!buscando && items.length === 0 ? (
                <tr><td colSpan={7} className="p-12"><EmptyState icon={<ClipboardList size={22} />} title="Sin historias clínicas" description="No hay registros que coincidan con los filtros." /></td></tr>
              ) : items.map((item) => (
                <tr key={item.id} className="border-t border-neutral-50 transition-colors hover:bg-neutral-50/50">
                  <td className="px-4 py-3 font-medium text-neutral-900">{item.paciente.nombres} {item.paciente.apellidos}</td>
                  <td className="px-4 py-3 text-neutral-600">{item.paciente.numeroIdentificacion}</td>
                  <td className="px-4 py-3 font-medium text-neutral-700">{item.totalHc}</td>
                  <td className="px-4 py-3"><Badge variant="success">{item.firmadas}</Badge></td>
                  <td className="px-4 py-3"><Badge variant={item.pendientes > 0 ? 'warning' : 'neutral'}>{item.pendientes}</Badge></td>
                  <td className="whitespace-nowrap px-4 py-3 text-neutral-600">{formatFechaEc(item.ultimaFecha)}</td>
                  <td className="px-4 py-3 text-right">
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
