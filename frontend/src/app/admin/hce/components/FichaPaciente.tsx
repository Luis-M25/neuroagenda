'use client';

import { useId, useState } from 'react';
import { ChevronDown, TriangleAlert, UserRound } from 'lucide-react';
import { cantidadConUnidad, cn, etiquetaDatoPaciente } from '@/lib/utils';
import { fechaConsulta, fechaResumen, type ConsultaHCE } from './consulta-hce';
import { nombreVisible } from '@/lib/nombres-persona';

export type PacienteFicha = {
  nombres?: string;
  apellidos?: string;
  numeroIdentificacion?: string;
  fechaNacimiento?: string;
  genero?: string;
  estadoCivil?: string;
  grupoSanguineo?: string;
  telefono?: string;
  direccion?: string;
  canton?: string;
  provincia?: string;
  tipoSeguro?: string;
  alergias?: string | null;
};

type EspecialistaFicha = {
  nombres?: string;
  apellidos?: string;
  especialidad?: string;
};

type Props = {
  paciente: PacienteFicha;
  especialista?: EspecialistaFicha;
  consultas: ConsultaHCE[];
};

export function FichaPaciente({ paciente, especialista, consultas }: Props) {
  const [mostrarDatos, setMostrarDatos] = useState(false);
  const datosId = useId();
  const ordenadas = [...consultas].sort((a, b) => fechaConsulta(a.createdAt) - fechaConsulta(b.createdAt));
  const enProceso = consultas.filter((consulta) => !consulta.firmada).length;
  const iniciales = `${paciente.nombres?.[0] || ''}${paciente.apellidos?.[0] || ''}`.toUpperCase();
  const direccion = [paciente.direccion, paciente.canton, paciente.provincia].filter(Boolean).join(', ');
  const identificacion = [
    paciente.fechaNacimiento && calcEdad(paciente.fechaNacimiento),
    paciente.genero && valorLegible(paciente.genero),
    paciente.numeroIdentificacion && `ID ${paciente.numeroIdentificacion}`,
  ].filter(Boolean).join(' · ');
  const datosPersonales = [
    ['Fecha de nacimiento', fechaNacimiento(paciente.fechaNacimiento)],
    ['Estado civil', valorLegible(paciente.estadoCivil)],
    ['Grupo sanguíneo', valorLegible(paciente.grupoSanguineo)],
    ['Teléfono', paciente.telefono || 'No especificado'],
    ['Seguro médico', valorLegible(paciente.tipoSeguro)],
    ['Dirección', direccion || 'No especificada'],
  ];

  return (
    <section aria-label="Ficha del paciente" className="rounded-xl border border-neutral-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2 sm:gap-x-3 sm:px-4">
        <div className="flex min-w-0 basis-full items-center gap-2.5 md:flex-[1_1_17rem]">
          <div aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-100 text-sm font-bold text-primary-900">
            {iniciales || '—'}
          </div>
          <div className="min-w-0 wrap-anywhere">
            <h2 className="font-bold leading-tight tracking-tight sm:text-lg">
              {nombreVisible(paciente)}
            </h2>
            {identificacion && <p className="text-xs leading-4 text-neutral-700 sm:text-sm">{identificacion}</p>}
          </div>
        </div>

        {especialista && (
          <div className="flex min-w-0 flex-[1_1_6.5rem] items-start gap-1 rounded-md bg-primary-50 px-1.5 py-1 text-xs leading-4 text-primary-900 sm:gap-1.5 sm:px-2 md:flex-[0_1_14rem]">
            <UserRound size={15} aria-hidden="true" className="shrink-0" />
            <div className="min-w-0 wrap-break-word">
              <p className="font-semibold">Dr/a. {nombreVisible(especialista)}</p>
              <p className="text-neutral-700">{especialista.especialidad || 'Especialidad no indicada'}</p>
            </div>
          </div>
        )}

        <button
          type="button"
          aria-expanded={mostrarDatos}
          aria-controls={datosId}
          onClick={() => setMostrarDatos((valor) => !valor)}
          className="ml-auto inline-flex min-h-8 shrink-0 items-center gap-1 rounded-md border border-neutral-200 px-2 text-xs font-semibold text-primary-900 hover:bg-primary-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-800"
        >
          Datos personales <ChevronDown size={15} aria-hidden="true" className={cn(mostrarDatos && 'rotate-180')} />
        </button>
      </div>

      {paciente.alergias && (
        <div role="note" className="mx-3 mb-2 flex items-start gap-1.5 rounded-md bg-danger-50 px-2 py-1.5 text-xs leading-4 text-danger-800 sm:mx-4 sm:text-sm">
          <TriangleAlert size={16} aria-hidden="true" className="shrink-0" />
          <p className="min-w-0 wrap-break-word"><strong>Alergias:</strong> {paciente.alergias}</p>
        </div>
      )}

      <div id={datosId} hidden={!mostrarDatos}>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-neutral-200 px-3 py-2.5 sm:grid-cols-3 sm:px-4 min-[1360px]:grid-cols-6">
          {datosPersonales.map(([etiqueta, valor]) => (
            <div key={etiqueta} className="min-w-0">
              <dt className="text-xs text-neutral-700">{etiqueta}</dt>
              <dd className="wrap-break-word text-sm font-semibold">{valor}</dd>
            </div>
          ))}
        </dl>
      </div>

      <dl aria-label="Indicadores del historial" className="grid grid-cols-2 gap-px overflow-hidden rounded-b-xl border-t border-neutral-200 bg-neutral-200 sm:grid-cols-4">
        <Indicador etiqueta="Atenciones" valor={String(consultas.length)} />
        <Indicador etiqueta="En proceso" valor={String(enProceso)} claseValor="text-warning-900" />
        <Indicador
          valor={fechaResumen(ordenadas[0]?.createdAt)}
          etiqueta="Primera atención"
        />
        <Indicador
          valor={fechaResumen(ordenadas[ordenadas.length - 1]?.createdAt)}
          etiqueta="Última atención"
        />
      </dl>
    </section>
  );
}

function Indicador({ valor, etiqueta, claseValor }: {
  valor: string;
  etiqueta: string;
  claseValor?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col bg-neutral-50 px-3 py-1.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-x-2 sm:px-4">
      <dt className="text-xs text-neutral-700">{etiqueta}</dt>
      <dd className={cn('min-w-0 wrap-break-word text-sm font-bold leading-5 tabular-nums', claseValor)}>{valor}</dd>
    </div>
  );
}

function calcEdad(fecha: string): string {
  const hoy = new Date();
  const nacimiento = new Date(fecha);
  if (Number.isNaN(nacimiento.getTime())) return '';
  let edad = hoy.getUTCFullYear() - nacimiento.getUTCFullYear();
  const mes = hoy.getUTCMonth() - nacimiento.getUTCMonth();
  if (mes < 0 || (mes === 0 && hoy.getUTCDate() < nacimiento.getUTCDate())) edad--;
  return cantidadConUnidad(edad, 'año', 'años');
}

function valorLegible(valor?: string | null): string {
  const texto = valor?.trim();
  if (!texto) return 'No especificado';
  const normalizado = texto.toUpperCase().replace(/\s+/g, '_');
  if (normalizado === 'NO_ESPECIFICADO') return 'No especificado';
  if (normalizado === 'PRUEBA') return 'Prueba';
  const etiqueta = etiquetaDatoPaciente(normalizado);
  return etiqueta === normalizado ? texto.replace(/_/g, ' ') : etiqueta;
}

function fechaNacimiento(valor?: string): string {
  if (!valor) return 'No especificada';
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'No especificada';
  const dia = String(fecha.getUTCDate()).padStart(2, '0');
  const mes = String(fecha.getUTCMonth() + 1).padStart(2, '0');
  return `${dia}/${mes}/${fecha.getUTCFullYear()}`;
}
