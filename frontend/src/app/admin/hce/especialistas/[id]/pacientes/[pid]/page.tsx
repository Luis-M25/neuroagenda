'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ChevronRight, Home } from 'lucide-react';
import { hceApi } from '@/lib/api-client';
import { ROUTES } from '@/lib/routes';
import { FichaPaciente, type PacienteFicha } from '@/app/admin/hce/components/FichaPaciente';
import { HistorialConsultas } from '@/app/admin/hce/components/HistorialConsultas';
import type { ConsultaHCE } from '@/app/admin/hce/components/consulta-hce';
import { Aviso } from '@/components/ui/aviso';

type HistorialPaciente = PacienteFicha & { consultasHCE?: ConsultaHCE[] };
const enlaceRuta = 'inline-flex min-h-7 items-center rounded-sm hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-800';

export default function HcePacientePage() {
  const { id, pid } = useParams<{ id: string; pid: string }>();
  const pacientesHref = `${ROUTES.admin.hceEspecialistas}/${id}/pacientes`;

  return (
    <div className="min-w-0 space-y-2.5 text-neutral-950">
      <nav
        aria-label="Migas de pan"
        className="hidden border-b border-neutral-200 bg-neutral-100/80 py-0.5 text-sm text-neutral-700 lg:-mx-6 lg:-mt-6 lg:block lg:px-6 lg:pr-16 xl:-mx-8 xl:px-8 xl:pr-16"
      >
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <li>
            <Link href={ROUTES.admin.root} aria-label="Panel principal" className={`${enlaceRuta} min-w-7 justify-center`}>
              <Home size={17} aria-hidden="true" />
            </Link>
          </li>
          <li><Link href={ROUTES.admin.hce} className={enlaceRuta}>HCE</Link></li>
          <li className="flex items-center gap-2">
            <ChevronRight size={13} aria-hidden="true" />
            <Link href={ROUTES.admin.hceEspecialistas} className={enlaceRuta}>Especialistas</Link>
          </li>
          <li className="flex items-center gap-2">
            <ChevronRight size={13} aria-hidden="true" />
            <Link href={pacientesHref} className={enlaceRuta}>Pacientes</Link>
          </li>
          <li className="flex items-center gap-2 font-semibold text-neutral-950" aria-current="page">
            <ChevronRight size={13} aria-hidden="true" />
            Historial clínico
          </li>
        </ol>
      </nav>

      <header className="flex min-h-8 items-center gap-2.5">
        <Link
          href={pacientesHref}
          aria-label="Volver a pacientes"
          title="Volver a pacientes"
          className="grid size-8 shrink-0 place-items-center rounded-md border border-neutral-200 bg-white text-primary-900 hover:bg-primary-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-800"
        >
          <ArrowLeft size={17} aria-hidden="true" />
        </Link>
        <h1 className="min-w-0 text-lg font-bold leading-tight tracking-tight sm:text-xl">Historial clínico del paciente</h1>
      </header>

      <ContenidoHistorial key={`${id}:${pid}`} especialistaId={id} pacienteId={pid} />
    </div>
  );
}

function ContenidoHistorial({ especialistaId, pacienteId }: { especialistaId: string; pacienteId: string }) {
  const [historial, setHistorial] = useState<HistorialPaciente | null>();
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    let vigente = true;
    hceApi.getHistorialPaciente(pacienteId, especialistaId)
      .then((datos) => {
        if (vigente) setHistorial(datos as unknown as HistorialPaciente | null);
      })
      .catch(() => {
        if (vigente) setHistorial(null);
      });
    return () => { vigente = false; };
  }, [especialistaId, pacienteId, intento]);

  if (historial === undefined) {
    return (
      <div role="status" className="space-y-2.5">
        <span className="sr-only">Cargando historial clínico</span>
        <div aria-hidden="true" className="h-44 rounded-xl bg-neutral-100 motion-safe:animate-pulse sm:h-32" />
        <div aria-hidden="true" className="h-72 rounded-xl bg-neutral-100 motion-safe:animate-pulse" />
      </div>
    );
  }

  if (historial === null) {
    return (
      <Aviso tipo="error" titulo="No se pudo cargar el historial clínico." accion={
        <button
          type="button"
          className="min-h-8 rounded-sm font-semibold text-danger-800 hover:underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-danger-700"
          onClick={() => {
            setHistorial(undefined);
            setIntento((valor) => valor + 1);
          }}
        >
          Reintentar
        </button>
      }>Compruebe su conexión e inténtelo de nuevo.</Aviso>
    );
  }

  const consultas = historial.consultasHCE ?? [];
  return (
    <>
      <FichaPaciente paciente={historial} especialista={consultas[0]?.especialista} consultas={consultas} />
      <HistorialConsultas consultas={consultas} especialistaId={especialistaId} pacienteId={pacienteId} />
    </>
  );
}
