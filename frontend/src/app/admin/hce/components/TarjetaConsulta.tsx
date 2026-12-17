'use client';

import Link from 'next/link';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { contenidoResumenConsulta, fechaResumen, type ConsultaHCE } from './consulta-hce';
import { nombreVisible } from '@/lib/nombres-persona';

const seccionesResumen = [
  { campo: 'diagnosticos', titulo: 'Diagnóstico' },
  { campo: 'evoluciones', titulo: 'Evolución clínica' },
  { campo: 'prescripciones', titulo: 'Prescripción' },
  { campo: 'pedidos', titulo: 'Solicitudes y resultados' },
  { campo: 'signosVitales', titulo: 'Signos vitales' },
  { campo: 'optometria', titulo: 'Informe de optometría' },
] as const;

const claseAccion = 'inline-flex min-h-7 items-center gap-0.5 whitespace-nowrap rounded-sm px-0.5 text-xs font-semibold text-primary-900 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-800 sm:gap-1 sm:px-1';

type Props = {
  consulta: ConsultaHCE;
  numeroHce: number;
  href: string;
  mostrarEspecialista: boolean;
  resumenAbierto: boolean;
  onAlternarResumen: () => void;
};

export function TarjetaConsulta({
  consulta,
  numeroHce,
  href,
  mostrarEspecialista,
  resumenAbierto,
  onAlternarResumen,
}: Props) {
  const contenido = contenidoResumenConsulta(consulta);
  const secciones = seccionesResumen.filter(({ campo }) => contenido[campo].length > 0);
  const resumenId = `resumen-hce-${consulta.id}`;
  const tituloId = `titulo-hce-${consulta.id}`;
  const etiquetaHce = `HCE ${String(numeroHce).padStart(3, '0')}`;
  const tieneResumen = secciones.length > 0;
  const abierto = tieneResumen && resumenAbierto;
  const especialista = consulta.especialista;
  const nombreEspecialista = nombreVisible(especialista ?? {});
  const autoria = [especialista?.especialidad, nombreEspecialista].filter(Boolean).join(' · ');

  return (
    <article
      aria-labelledby={tituloId}
      className={cn(
        'min-w-0 rounded-lg border bg-white px-2 py-1.5 sm:px-3',
        abierto ? 'border-primary-400' : 'border-neutral-200',
      )}
    >
      <div className="flex min-w-0 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs leading-4 sm:gap-x-2">
            <time dateTime={consulta.createdAt} className="font-medium tabular-nums text-neutral-700">
              {fechaResumen(consulta.createdAt)}
            </time>
            <span className="rounded bg-primary-50 px-1.5 py-0.5 font-semibold text-primary-900">{etiquetaHce}</span>
            <span className={cn(
              'rounded-full px-1.5 py-0.5 font-medium',
              consulta.firmada ? 'bg-success-50 text-success-800' : 'bg-warning-100 text-warning-900',
            )}>
              {consulta.firmada ? 'Firmada' : 'En proceso'}
            </span>
          </div>
          <h3
            id={tituloId}
            title={consulta.motivoConsulta || undefined}
            className="line-clamp-2 wrap-break-word text-sm font-semibold leading-5 sm:line-clamp-1"
          >
            {consulta.motivoConsulta || 'Atención sin motivo registrado'}
          </h3>
          {mostrarEspecialista && autoria && <p className="wrap-break-word text-xs text-neutral-700">{autoria}</p>}
        </div>

        <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-1.5 sm:shrink-0">
          {tieneResumen && (
            <button
              type="button"
              aria-expanded={abierto}
              aria-controls={resumenId}
              aria-describedby={tituloId}
              onClick={onAlternarResumen}
              className={claseAccion}
            >
              <ChevronDown size={14} aria-hidden="true" className={cn(abierto && 'rotate-180')} />
              {abierto ? 'Ocultar resumen' : 'Ver resumen'}
            </button>
          )}
          <Link href={href} prefetch={false} aria-label={`Ver HCE completa: ${etiquetaHce}`} className={claseAccion}>
            Ver HCE completa <ChevronRight size={14} aria-hidden="true" />
          </Link>
          <BotonRegistro entidad="ConsultaHCE" id={consulta.id} titulo={`consulta ${etiquetaHce}`} datos={consulta} />
        </div>
      </div>

      <div id={resumenId}>
        {abierto && (
          <dl className="mt-1.5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-x-3 gap-y-2 rounded-md bg-neutral-50 px-2.5 py-2">
            {secciones.map(({ campo, titulo }) => (
              <div key={campo} className="min-w-0">
                <dt className="text-xs font-semibold">{titulo}</dt>
                <dd className="wrap-break-word text-sm leading-5 text-neutral-700">{contenido[campo].join(' · ')}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </article>
  );
}
