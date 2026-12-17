import Link from 'next/link';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { CalendarDays, Droplet, Eye, FileText, MapPin, Phone, Shield, Stethoscope, UserRound } from 'lucide-react';
import { ROUTES } from '@/lib/routes';
import { cantidadConUnidad, etiquetaDatoPaciente, etiquetaEstadoCita } from '@/lib/utils';
import { nombreVisible } from '@/lib/nombres-persona';

const estadoColor: Record<string, string> = {
  EN_ATENCION: 'bg-success-100 text-success-800',
  ATENDIDA: 'bg-success-100 text-success-800',
  PENDIENTE: 'bg-warning-100 text-warning-900',
  EN_ESPERA: 'bg-purple-100 text-purple-800',
  CONFIRMADA: 'bg-primary-100 text-primary-800',
  CANCELADA: 'bg-danger-100 text-danger-800',
};

function EstadoAtencion({ estado }: { estado: string }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${estadoColor[estado] ?? 'bg-neutral-100 text-neutral-700'}`}>
    <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />{etiquetaEstadoCita(estado)}
  </span>;
}

interface CitaHistorial {
  id: string;
  fecha?: string;
  horaInicio?: string;
  especialidad?: string;
  motivo?: string;
  estado?: string;
  especialista?: { nombres?: string; apellidos?: string };
}

interface PacienteResumen {
  id: string;
  nombres: string;
  apellidos: string;
  numeroIdentificacion?: string;
  fechaNacimiento?: string;
  telefono?: string;
  genero?: string;
  direccion?: string;
  grupoSanguineo?: string;
  tipoSeguro?: string;
  citas?: CitaHistorial[];
}

const fechaCivil = (fecha?: string) => fecha?.slice(0, 10).split('-').reverse().join('/') || '—';

export function ResumenAtencion({ paciente, hora, estado }: {
  paciente: PacienteResumen | null;
  hora?: string;
  estado: string;
}) {
  const nombre = paciente ? nombreVisible(paciente) : 'Paciente';
  const nacimiento = paciente?.fechaNacimiento?.slice(0, 10);
  const hoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guayaquil' }).format(new Date());
  const edad = nacimiento ? Number(hoy.slice(0, 4)) - Number(nacimiento.slice(0, 4)) - Number(hoy.slice(5) < nacimiento.slice(5)) : null;
  const datos = [
    { icono: CalendarDays, titulo: 'Edad', valor: edad === null ? undefined : `${cantidadConUnidad(edad, 'año', 'años')} · ${fechaCivil(nacimiento)}` },
    { icono: UserRound, titulo: 'Sexo', valor: paciente?.genero?.toLowerCase() },
    { icono: Droplet, titulo: 'Tipo de sangre', valor: paciente?.grupoSanguineo && etiquetaDatoPaciente(paciente.grupoSanguineo) },
    { icono: Phone, titulo: 'Teléfono', valor: paciente?.telefono },
    { icono: MapPin, titulo: 'Dirección', valor: paciente?.direccion },
    { icono: Shield, titulo: 'Seguro', valor: paciente?.tipoSeguro && etiquetaDatoPaciente(paciente.tipoSeguro) },
  ];
  const citas = paciente?.citas ?? [];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 py-2">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary-100 text-primary-700"><Stethoscope size={28} aria-hidden="true" /></span>
        <div><h1 className="text-2xl font-bold tracking-tight text-neutral-900 sm:text-3xl">Atención médica</h1>
          <p className="text-sm text-neutral-700">{nombre}{hora ? ` — ${hora.slice(0, 5)}` : ''}</p></div>
        <EstadoAtencion estado={estado} />
      </div>
      <section id="atencion-paciente" tabIndex={-1} className="scroll-mt-24 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm sm:p-5">
        <h2 className="mb-3 flex items-center gap-2 font-semibold text-neutral-900"><UserRound size={19} className="text-primary-700" aria-hidden="true" /> Datos del paciente</h2>
        <div className="grid items-center gap-4 lg:grid-cols-[minmax(12rem,1fr)_3fr]">
          <div className="flex items-center gap-3 lg:border-r lg:border-neutral-200 lg:pr-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary-100 text-primary-700"><UserRound size={24} aria-hidden="true" /></span>
            <div className="min-w-0">
              <p className="wrap-break-word font-bold text-neutral-900">{nombre}</p>
              <p className="text-sm text-neutral-600">{paciente?.numeroIdentificacion ? `ID: ${paciente.numeroIdentificacion}` : 'Identificación no disponible'}</p>
            </div>
          </div>
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {datos.map(({ icono: Icono, titulo, valor }) => (
              <div key={titulo} className="flex min-w-0 items-center gap-2 text-sm">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary-50 text-primary-700"><Icono size={16} aria-hidden="true" /></span>
                <div className="min-w-0 wrap-break-word"><dt className="inline font-semibold">{titulo}: </dt><dd className="inline text-neutral-700">{valor || '—'}</dd></div>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section className="rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex flex-wrap items-center gap-2 font-semibold text-neutral-900"><FileText size={19} className="text-primary-700" aria-hidden="true" /> Historial clínico <span className="text-sm font-normal text-neutral-600">({citas.length} {citas.length === 1 ? 'cita visible' : 'citas visibles'})</span></h2>
          {paciente && <Link href={`${ROUTES.especialista.hce}/${encodeURIComponent(paciente.id)}`} className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 px-3 py-2 text-xs font-medium text-primary-800 hover:bg-primary-50"><Eye size={16} aria-hidden="true" /> Ver historial completo</Link>}
        </div>
        {citas.length ? (
          <div tabIndex={0} role="region" aria-label="Tabla de citas del paciente" className="max-h-48 overflow-auto rounded-lg border border-neutral-100">
            <table className="w-full min-w-160 text-left text-sm">
              <thead className="sticky top-0 bg-primary-50 text-neutral-800"><tr>{['Fecha', 'Profesional', 'Especialidad', 'Motivo', 'Estado', 'Ver'].map((titulo) => <th key={titulo} scope="col" className="px-3 py-2 font-semibold">{titulo}</th>)}</tr></thead>
              <tbody>{citas.map((cita) => <tr key={cita.id} className="border-t border-neutral-100 even:bg-neutral-50">
                <td className="whitespace-nowrap px-3 py-2">{fechaCivil(cita.fecha)} {cita.horaInicio?.slice(0, 5)}</td>
                <td className="px-3 py-2">{cita.especialista ? nombreVisible(cita.especialista) : '—'}</td>
                <td className="px-3 py-2">{cita.especialidad || '—'}</td><td className="px-3 py-2">{cita.motivo || '—'}</td>
                <td className="px-3 py-2">{cita.estado ? <EstadoAtencion estado={cita.estado} /> : '—'}</td>
                <td className="px-3 py-2"><BotonRegistro entidad="Cita" id={cita.id} titulo={`cita del ${fechaCivil(cita.fecha)}`} datos={{ ...cita, notaAdmin: undefined }} /></td>
              </tr>)}</tbody>
            </table>
          </div>
        ) : <p className="rounded-lg bg-neutral-50 p-3 text-sm text-neutral-600">No hay citas para mostrar.</p>}
      </section>
    </div>
  );
}
