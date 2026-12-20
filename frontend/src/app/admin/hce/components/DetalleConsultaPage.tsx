'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Calendar, RefreshCw, Stethoscope } from 'lucide-react';
import { hceApi } from '@/lib/api-client';
import { ROUTES } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { nombreVisible } from '@/lib/nombres-persona';
import { DetalleConsulta } from './DetalleConsulta';
import { formatoFecha, resumenConsulta, type ConsultaHCE } from './consulta-hce';

type Props = {
  especialistaId?: string;
  pacienteId: string;
  consultaId: string;
  /** Regreso y descarga del PDF cuando el detalle se abre desde el especialista. */
  volverA?: string;
};

type EstadoConsulta = {
  clave: string;
  consulta: ConsultaHCE | null;
  error: string;
  cargando: boolean;
};

export function DetalleConsultaPage({ especialistaId, pacienteId, consultaId, volverA }: Props) {
  const clave = `${especialistaId}:${pacienteId}:${consultaId}`;
  const [estado, setEstado] = useState<EstadoConsulta>({
    clave,
    consulta: null,
    error: '',
    cargando: true,
  });
  const [intento, setIntento] = useState(0);
  const volverHref = volverA ?? (especialistaId
    ? `${ROUTES.admin.hceEspecialistas}/${encodeURIComponent(especialistaId)}/pacientes/${encodeURIComponent(pacienteId)}`
    : `${ROUTES.admin.pacientes}/${encodeURIComponent(pacienteId)}?tab=hce`);
  const cargando = estado.clave !== clave || estado.cargando;
  const consulta = estado.clave === clave ? estado.consulta : null;
  const error = estado.clave === clave ? estado.error : '';
  const resumen = consulta ? resumenConsulta(consulta) : '';

  useEffect(() => {
    let vigente = true;

    hceApi.getConsulta(consultaId, volverA ? 'propia' : 'admin')
      .then((respuesta) => {
        if (!vigente) return;
        const datos = respuesta as unknown as ConsultaHCE;
        if ((datos?.paciente?.id ?? datos?.pacienteId) !== pacienteId) {
          throw new Error('La HCE no pertenece al paciente indicado.');
        }
        if (especialistaId && (datos.especialista?.id ?? datos.especialistaId) !== especialistaId) {
          throw new Error('La HCE no pertenece al especialista indicado.');
        }
        setEstado({ clave, consulta: datos, error: '', cargando: false });
      })
      .catch((e: any) => {
        if (vigente) {
          setEstado({
            clave,
            consulta: null,
            error: e?.message || 'No se pudo cargar el detalle de la HCE.',
            cargando: false,
          });
        }
      });

    return () => {
      vigente = false;
    };
  }, [clave, consultaId, pacienteId, especialistaId, volverA, intento]);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={volverHref}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-semibold text-neutral-800 shadow-sm transition-colors hover:bg-neutral-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-700"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Volver al historial
        </Link>
        {consulta && (
          <span className={cn(
            'rounded-full px-3 py-1 text-xs font-semibold',
            consulta.firmada ? 'bg-success-50 text-success-700' : 'bg-neutral-100 text-neutral-700',
          )}>
            {consulta.firmada ? 'HCE firmada' : 'HCE en proceso'}
          </span>
        )}
      </div>

      {cargando && (
        <div role="status" className="flex justify-center py-16">
          <span className="sr-only">Cargando detalle de la HCE</span>
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
        </div>
      )}

      {!cargando && error && (
        <section role="alert" className="aviso aviso-error p-6">
          <h1 className="text-lg font-bold">No se pudo abrir la HCE</h1>
          <p className="mt-1 text-sm">{error}</p>
          <button
            type="button"
            onClick={() => {
              setEstado({ clave, consulta: null, error: '', cargando: true });
              setIntento((valor) => valor + 1);
            }}
            className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-danger-300 bg-white px-3 py-2 text-sm font-semibold text-danger-700 hover:bg-danger-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-700"
          >
            <RefreshCw size={15} aria-hidden="true" /> Reintentar
          </button>
        </section>
      )}

      {!cargando && !error && consulta && (
        <article className="overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm">
          <header className="border-b border-neutral-200 bg-primary-50 px-5 py-5 sm:px-7 sm:py-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary-700">
                  Historia clínica electrónica
                </p>
                <h1 className="mt-1 text-2xl font-bold text-neutral-900">Detalle de la HCE</h1>
                <p className="mt-2 font-semibold text-neutral-900">
                  {nombreVisible(consulta.paciente ?? {})}
                </p>
                <p className="mt-0.5 text-sm text-neutral-600">
                  {consulta.paciente?.numeroIdentificacion}
                  {consulta.paciente?.numeroIdentificacion ? ' · ' : ''}
                  {[consulta.especialista?.especialidad, nombreVisible(consulta.especialista ?? {})]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2 rounded-lg border border-primary-200 bg-white px-3 py-2 text-sm text-neutral-700">
                <Calendar size={16} aria-hidden="true" className="text-primary-600" />
                <time dateTime={consulta.createdAt}>{formatoFecha(consulta.createdAt)}</time>
              </div>
            </div>
          </header>

          <div className="space-y-6 px-5 py-6 sm:px-7">
            {resumen && (
              <div className="rounded-xl border border-primary-100 bg-primary-50 p-4">
                <p className="flex items-center gap-2 text-sm font-semibold text-primary-900">
                  <Stethoscope size={15} aria-hidden="true" /> Registrado en esta HCE
                </p>
                <p className="mt-1 text-sm leading-6 text-primary-900">{resumen}</p>
              </div>
            )}
            <DetalleConsulta consulta={consulta} conPdf={Boolean(volverA)} />
          </div>
        </article>
      )}
    </div>
  );
}
