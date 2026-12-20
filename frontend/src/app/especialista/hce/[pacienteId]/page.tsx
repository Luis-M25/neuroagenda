'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { toast } from 'sonner';
import { hceApi } from '@/lib/api-client';
import { ROUTES } from '@/lib/routes';
import { useCarga } from '@/hooks/useCarga';
import { FichaPaciente, type PacienteFicha } from '@/app/admin/hce/components/FichaPaciente';
import { HistorialConsultas } from '@/app/admin/hce/components/HistorialConsultas';
import type { ConsultaHCE } from '@/app/admin/hce/components/consulta-hce';
import { HistorialClinicoResumen } from '@/components/hce/HistorialClinicoResumen';
import { OcupacionEscolaridadForm } from '@/components/hce/OcupacionEscolaridadForm';
import { ActividadFuncionalUnificadaForm } from '@/components/hce/ActividadFuncionalUnificadaForm';
import { SeccionHce } from '@/components/hce/SeccionHce';

type Historial = PacienteFicha & { consultasHCE?: ConsultaHCE[] };
type Modulo = { modulo: string; habilitado?: boolean; orden?: number };

/** Historia clínica del paciente en modo lectura: se escribe únicamente al atender la cita. */
export default function EspecialistaHcePacientePage() {
  const { pacienteId } = useParams<{ pacienteId: string }>();
  const [historial, setHistorial] = useState<Historial | null>(null);
  const [modulos, setModulos] = useState<Modulo[]>([]);
  const { cargando } = useCarga(`hce-especialista:${pacienteId}`, async () => {
    const datos = (await hceApi.getHistorialPaciente(pacienteId)) as unknown as Historial;
    const especialistaId = datos.consultasHCE?.[0]?.especialista?.id;
    const lista = especialistaId ? await hceApi.getModulos(especialistaId).catch(() => []) : [];
    return { datos, lista: Array.isArray(lista) ? (lista as unknown as Modulo[]) : [] };
  }, {
    alCargar: ({ datos, lista }) => {
      setHistorial(datos);
      setModulos(lista);
    },
    alError: (error) => toast.error(error.message || 'No se pudo cargar la historia clínica'),
  });

  if (cargando) {
    return (
      <div role="status" className="flex justify-center py-12">
        <span className="sr-only">Cargando historia clínica</span>
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
      </div>
    );
  }

  if (!historial) return <p className="py-12 text-center text-neutral-500">Paciente no encontrado</p>;

  const consultas = historial.consultasHCE ?? [];
  const habilitado = (clave: string) => modulos.some((modulo) => modulo.modulo === clave && modulo.habilitado);
  const ordenModulo = (clave: string) => {
    const habilitados = modulos.filter((modulo) => modulo.habilitado).sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0));
    const indice = habilitados.findIndex((modulo) => modulo.modulo === clave);
    return indice < 0 ? 999 : indice;
  };
  const claveOcupacion = habilitado('ocupacion_escolaridad')
    ? 'ocupacion_escolaridad'
    : habilitado('ocupacion_escolaridad_nino') ? 'ocupacion_escolaridad_nino' : null;
  const tituloOcupacion = claveOcupacion === 'ocupacion_escolaridad_nino'
    ? 'Ocupación, escolaridad y responsables del cuidado'
    : 'Historial ocupacional';
  const claveActividad = habilitado('actividad_funcional')
    ? 'actividad_funcional'
    : habilitado('actividad_funcional_nino') ? 'actividad_funcional_nino' : null;
  return (
    <div className="min-w-0 space-y-4">
      <Link href={ROUTES.especialista.hce} className="inline-flex items-center gap-1 text-sm text-primary-600 hover:text-primary-700">
        <ArrowLeft size={14} aria-hidden="true" /> Volver a pacientes
      </Link>
      <h1 className="text-lg font-bold tracking-tight sm:text-xl">Historial clínico del paciente</h1>

      <FichaPaciente paciente={historial} especialista={consultas[0]?.especialista} consultas={consultas} />
      <HistorialConsultas consultas={consultas} especialistaId={consultas[0]?.especialista?.id} pacienteId={pacienteId}
        base={`${ROUTES.especialista.hce}/${encodeURIComponent(pacienteId)}/consultas`} />
      <HistorialClinicoResumen pacienteId={pacienteId} />

      {claveOcupacion && (
        <OcupacionEscolaridadForm
          pacienteId={pacienteId}
          titulo={tituloOcupacion}
          editable={false}
          orden={ordenModulo(claveOcupacion)}
          defaultCollapsed
        />
      )}
      {claveActividad && (
        <SeccionHce titulo="Actividad y funcionalidad" orden={ordenModulo(claveActividad)} defaultCollapsed>
          <ActividadFuncionalUnificadaForm pacienteId={pacienteId} editable={false} />
        </SeccionHce>
      )}
    </div>
  );
}
