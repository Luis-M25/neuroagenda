'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { CalendarCheck, Download, FileText, Filter } from 'lucide-react';
import { toast } from 'sonner';
import { reportesApi } from '@/lib/api-client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import type { AsistenciaPacienteReporte, AsistenciasFiltros } from '@/types/reportes';
import { ReportPagination } from './ReportPagination';
import { etiquetaEstadoCita } from '@/lib/utils';
import { fieldClass, formatFechaEc } from './reportes.utils';
import { TextoInput } from '@/components/forms/CampoConContador';

type FilterState = Omit<AsistenciasFiltros, 'page' | 'limit' | 'pacienteId'>;

const EMPTY_FILTERS: FilterState = {
  q: '',
  estado: '',
  fechaInicio: '',
  fechaFin: '',
};

const ESTADOS = [
  'PENDIENTE',
  'CONFIRMADA',
  'EN_ESPERA',
  'EN_ATENCION',
  'ATENDIDA',
  'NO_ASISTIO',
  'CANCELADA',
];

export function AsistenciasPacienteTab() {
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [items, setItems] = useState<AsistenciaPacienteReporte[]>([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(50);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await reportesApi.getAsistenciasPorPaciente({
        ...appliedFilters,
        page,
        limit,
      });
      setItems(data.items);
      setTotal(data.total);
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, page, limit]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtrar = (event: FormEvent) => {
    event.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters });
  };

  const exportar = async () => {
    setExporting(true);
    try {
      await reportesApi.exportarCsv('asistencias-por-paciente', filters);
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setExporting(false);
    }
  };

  const descargarPdf = async (item: AsistenciaPacienteReporte) => {
    setDownloadingId(item.paciente.id);
    try {
      await reportesApi.descargarAsistenciasPacientePdf(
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
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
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
              <label className="mb-1 block text-xs font-medium text-neutral-600">Estado</label>
              <select value={filters.estado || ''} onChange={(event) => setFilters({ ...filters, estado: event.target.value })} className={fieldClass}>
                <option value="">Todos</option>
                {ESTADOS.map((estado) => <option key={estado} value={estado}>{etiquetaEstadoCita(estado)}</option>)}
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
              <Button type="submit" loading={loading} icon={<Filter size={14} />} size="sm">Filtrar</Button>
              <Button type="button" onClick={exportar} loading={exporting} icon={<Download size={14} />} variant="outline" size="sm">CSV</Button>
            </div>
          </div>
        </Card>
      </form>

      <Card padding="none">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-100 bg-neutral-50/50 text-left">
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Paciente</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Identificación</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Total citas</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Atendidas</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">No asistió</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-neutral-500">Última cita</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-neutral-500">PDF</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="p-10 text-center"><div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" /></td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={7} className="p-12"><EmptyState icon={<CalendarCheck size={22} />} title="Sin registros de asistencia" description="No hay citas que coincidan con los filtros." /></td></tr>
              ) : items.map((item) => (
                <tr key={item.id} className="border-t border-neutral-50 transition-colors hover:bg-neutral-50/50">
                  <td className="px-4 py-3 font-medium text-neutral-900">{item.paciente.nombres} {item.paciente.apellidos}</td>
                  <td className="px-4 py-3 text-neutral-600">{item.paciente.numeroIdentificacion}</td>
                  <td className="px-4 py-3 font-medium text-neutral-700">{item.totalCitas}</td>
                  <td className="px-4 py-3"><Badge variant="success">{item.atendidas}</Badge></td>
                  <td className="px-4 py-3"><Badge variant={item.noAsistieron > 0 ? 'warning' : 'neutral'}>{item.noAsistieron}</Badge></td>
                  <td className="whitespace-nowrap px-4 py-3 text-neutral-600">{formatFechaEc(item.ultimaCita)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      icon={<FileText size={14} />}
                      loading={downloadingId === item.paciente.id}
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
        <ReportPagination page={page} limit={limit} total={total} onPageChange={setPage} disabled={loading} />
      </Card>
    </div>
  );
}
