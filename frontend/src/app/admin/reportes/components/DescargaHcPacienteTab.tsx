'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileArchive,
  FileText,
  Search,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { toast } from 'sonner';
import { reportesApi } from '@/lib/api-client';
import { cantidadConUnidad } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { PacienteConHc, ResumenHcPaciente } from '@/types/reportes';
import { fieldClass, formatFechaEc } from './reportes.utils';
import { TextoInput } from '@/components/forms/CampoConContador';

export function DescargaHcPacienteTab() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PacienteConHc[]>([]);
  const [searching, setSearching] = useState(false);
  const [summary, setSummary] = useState<ResumenHcPaciente | null>(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    const value = query.trim();
    if (summary || loadingSummary) {
      setResults([]);
      setSearching(false);
      return;
    }
    if (value.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const data = await reportesApi.buscarPacientesConHc(value, 15, controller.signal);
        if (!controller.signal.aborted) setResults(data);
      } catch (error: any) {
        if (!controller.signal.aborted) {
          setResults([]);
          toast.error(error.message);
        }
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 180);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, summary, loadingSummary]);

  const seleccionar = async (paciente: PacienteConHc) => {
    setQuery(`${paciente.nombres} ${paciente.apellidos} — ${paciente.numeroIdentificacion}`);
    setResults([]);
    setSummary(null);
    setLoadingSummary(true);
    try {
      setSummary(await reportesApi.getResumenHcPaciente(paciente.id));
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoadingSummary(false);
    }
  };

  const notificarResultado = (
    formato: 'ZIP' | 'PDF unificado',
    result: { incluidas: number; excluidas: number; noDisponibles: number },
  ) => {
    const incluidas = cantidadConUnidad(result.incluidas, 'documento clínico', 'documentos clínicos');
    if (result.excluidas > 0 || result.noDisponibles > 0) {
      const detalles = [
        result.excluidas > 0 ? cantidadConUnidad(result.excluidas, 'consulta sin firmar', 'consultas sin firmar') : '',
        result.noDisponibles > 0 ? cantidadConUnidad(result.noDisponibles, 'PDF no disponible', 'PDF no disponibles') : '',
      ].filter(Boolean).join(' y ');
      toast.warning(`${formato} descargado con ${incluidas}. Exclusiones: ${detalles}.`);
    } else {
      toast.success(`${formato} descargado con ${incluidas} en orden cronológico.`);
    }
  };

  const descargarZip = async () => {
    if (!summary) return;
    setDownloadingZip(true);
    try {
      const result = await reportesApi.descargarHcPacienteZip(
        summary.paciente.id,
        summary.paciente.numeroIdentificacion,
      );
      notificarResultado('ZIP', result);
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setDownloadingZip(false);
    }
  };

  const descargarPdfUnificado = async () => {
    if (!summary) return;
    setDownloadingPdf(true);
    try {
      const result = await reportesApi.descargarHcPacientePdfUnificado(
        summary.paciente.id,
        summary.paciente.numeroIdentificacion,
      );
      notificarResultado('PDF unificado', result);
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <div className="max-w-2xl">
          <label className="mb-1 block text-sm font-medium text-neutral-700">Buscar paciente</label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
            <TextoInput
              maxLength={120}
              value={query}
              disabled={loadingSummary}
              onChange={(event) => {
                setQuery(event.target.value);
                setSummary(null);
              }}
              placeholder="Escriba nombre, apellido o identificación"
              className={`${fieldClass} pl-10`}
            />
            {searching && (
              <div className="pointer-events-none absolute inset-y-0 right-4 flex items-center" role="status">
                <span aria-hidden="true" className="size-4 rounded-full border-2 border-primary-500 border-t-transparent motion-safe:animate-spin" />
                <span className="sr-only">Buscando pacientes…</span>
              </div>
            )}
          </div>

          {results.length > 0 && (
            <div className="mt-2 max-h-80 overflow-y-auto rounded-xl border border-neutral-200 bg-white shadow-lg">
              {results.map((paciente) => (
                <button
                  key={paciente.id}
                  type="button"
                  disabled={searching}
                  onClick={() => seleccionar(paciente)}
                  className="flex w-full items-center gap-3 border-b border-neutral-100 px-4 py-3 text-left last:border-b-0 hover:bg-neutral-50"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-600">
                    <UserRound size={17} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-neutral-900">{paciente.nombres} {paciente.apellidos}</p>
                    <p className="text-xs text-neutral-500">{paciente.numeroIdentificacion}</p>
                  </div>
                  <div className="shrink-0 text-right text-xs text-neutral-500">
                    <p>{paciente.totalHc} HC</p>
                    <p>{paciente.firmadas} firmadas</p>
                  </div>
                </button>
              ))}
            </div>
          )}

          {!searching && query.trim().length >= 2 && results.length === 0 && !summary && (
            <p className="mt-2 text-xs text-neutral-500">No se encontraron pacientes con HC para esta búsqueda.</p>
          )}
        </div>
      </Card>

      {loadingSummary && (
        <Card><div className="flex justify-center py-10"><div className="h-7 w-7 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" /></div></Card>
      )}

      {summary && (
        <Card>
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                  <UserRound size={22} />
                </div>
                <div>
                  <h3 className="font-semibold text-neutral-900">{summary.paciente.nombres} {summary.paciente.apellidos}</h3>
                  <p className="text-sm text-neutral-500">{summary.paciente.numeroIdentificacion}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Badge variant="info">{summary.totalHc} HC registradas</Badge>
                <Badge variant="success">{summary.firmadas} firmadas</Badge>
                <Badge variant={summary.pendientes > 0 ? 'warning' : 'neutral'}>{summary.pendientes} pendientes</Badge>
              </div>

              {(summary.primeraFecha || summary.ultimaFecha) && (
                <p className="text-sm text-neutral-500">
                  Período: {formatFechaEc(summary.primeraFecha)} → {formatFechaEc(summary.ultimaFecha)}
                </p>
              )}

              <div className="space-y-2 text-sm">
                <p className="flex items-start gap-2 text-neutral-600">
                  <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-success-600" />
                  El ZIP o PDF unificado incluirá únicamente documentos firmados, del más antiguo al más reciente.
                </p>
                {summary.pendientes > 0 && (
                  <p className="flex items-start gap-2 text-warning-700">
                    <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                    Consultas sin firmar que se excluirán: {summary.pendientes}.
                  </p>
                )}
                {summary.pdfNoDisponible > 0 && (
                  <p className="flex items-start gap-2 text-neutral-600">
                    <ShieldCheck size={16} className="mt-0.5 shrink-0 text-primary-600" />
                    Se intentará recuperar {cantidadConUnidad(summary.pdfNoDisponible, 'PDF firmado no disponible', 'PDF firmados no disponibles')}.
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2">
              <Button
                onClick={descargarZip}
                loading={downloadingZip}
                disabled={summary.firmadas === 0 || downloadingPdf}
                icon={<FileArchive size={18} />}
                size="lg"
              >
                Descargar ZIP cronológico
              </Button>
              <Button
                onClick={descargarPdfUnificado}
                loading={downloadingPdf}
                disabled={summary.firmadas === 0 || downloadingZip}
                icon={<FileText size={18} />}
                variant="outline"
                size="lg"
              >
                Descargar PDF unificado
              </Button>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
