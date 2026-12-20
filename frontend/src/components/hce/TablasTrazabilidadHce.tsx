'use client';

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { apiClient } from '@/lib/api/client';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { useAuth } from '@/lib/auth-context';
import { vistaAlergia } from './registros-clinicos';

type Evento = { fecha: string; autor: string | null };
type Fila = { id: string; registro: Evento; actualizacion: Evento | null };
type Trazabilidad = {
  clinico: boolean;
  alergias: Array<Fila & { nombre?: string | null; gravedad?: string; tipo?: string; descripcion?: string }>;
  antecedentes: Array<Fila & { ambito?: string; categoria?: string | null; tipo?: string; descripcion?: string; activo: boolean }>;
  examenes: Array<Fila & { nombre?: string; resultado?: string | null }>;
  consultas?: Consulta[];
};
type Consulta = {
  id: string; createdAt: string; profesional: string | null; especialidad: string | null;
  motivoConsulta?: string | null; enfermedadActual?: string | null;
  versiones: Array<{ id: string; reemplazadaEn: string; autor: string | null; texto?: string }>;
};

const fechaEc = new Intl.DateTimeFormat('es-EC', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Guayaquil',
});

export function TablasTrazabilidadHce({ pacienteId }: { pacienteId: string }) {
  const { user } = useAuth();
  const autorizado = [user?.rol, ...(user?.roles ?? [])].some((rol) => ['ADMIN', 'ADMISION_PRINCIPAL', 'ADMISION'].includes(rol ?? ''));
  return autorizado && user ? <TrazabilidadPaciente key={`${user.id}:${user.rol}:${pacienteId}`} pacienteId={pacienteId} /> : null;
}

function TrazabilidadPaciente({ pacienteId }: { pacienteId: string }) {
  const [datos, setDatos] = useState<Trazabilidad | null>();
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    apiClient<Trazabilidad>(`/hce/paciente/${encodeURIComponent(pacienteId)}/trazabilidad`, { signal: controller.signal, cache: 'no-store' })
      .then((respuesta) => { if (!controller.signal.aborted) setDatos(respuesta); })
      .catch(() => { if (!controller.signal.aborted) setDatos(null); });
    return () => controller.abort();
  }, [pacienteId, intento]);

  if (datos === undefined) return <p role="status" className="p-4 text-sm text-neutral-700">Consultando la trazabilidad clínica…</p>;
  if (datos === null) return <div className="flex flex-wrap items-center gap-2 p-4 text-sm">
    <p role="alert">No se pudo cargar la trazabilidad clínica.</p>
    <button type="button" className="font-semibold text-primary-800 underline" onClick={() => { setDatos(undefined); setIntento((valor) => valor + 1); }}>Reintentar</button>
  </div>;
  const { clinico } = datos;
  return (
    <section aria-label="Registros clínicos y trazabilidad" className="space-y-4 p-4">
      <p className="text-sm text-neutral-700">
        {clinico ? 'Consulte quién registró y quién actualizó cada entrada.' : 'Vista de Admisión: se muestran autores y fechas de los registros; el contenido clínico está restringido.'}
      </p>
      <TablaConsultas consultas={datos.consultas ?? []} clinico={clinico} />
      <Tabla titulo="Alergias" entidad="Alergia" filas={datos.alergias}
        columnas={clinico ? ['Alergia', 'Descripción'] : []}
        contenido={(fila) => clinico ? [vistaAlergia(fila).titulo, vistaAlergia(fila).detalle] : []} />
      <Tabla titulo="Antecedentes" entidad="Antecedente" filas={datos.antecedentes}
        columnas={clinico ? ['Ámbito', 'Categoría', 'Antecedente', 'Vigencia'] : ['Vigencia']}
        contenido={(fila) => [...(clinico ? [fila.ambito, fila.categoria || fila.tipo, fila.descripcion] : []), fila.activo ? 'Vigente' : 'Inactivo']} />
      <Tabla titulo="Exámenes" entidad="ExamenComplementario" filas={datos.examenes}
        columnas={clinico ? ['Examen', 'Resultados'] : []}
        contenido={(fila) => clinico ? [fila.nombre, fila.resultado || 'Sin resultados registrados'] : []} />
    </section>
  );
}

function TablaConsultas({ consultas, clinico }: { consultas: Consulta[]; clinico: boolean }) {
  const columnas = ['Fecha', 'Profesional', 'Especialidad', ...(clinico ? ['Motivo', 'Enfermedad actual'] : []), 'Versiones anteriores'];
  return (
    <section className="min-w-0 rounded-lg border border-neutral-200 bg-white">
      <h3 className="px-3 py-2 text-sm font-semibold text-neutral-900">Consultas <span className="font-normal text-neutral-600">({consultas.length})</span></h3>
      {consultas.length ? (
        <div className="overflow-x-auto">
          <table aria-label="Consultas" className="w-full text-left text-sm">
            <thead className="border-y border-neutral-200 bg-neutral-50">
              <tr>{[...columnas, 'Ver'].map((columna) => <th key={columna} scope="col" className="px-3 py-2 font-semibold">{columna}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {consultas.map((consulta) => <tr key={consulta.id} className="align-top">
                <td className="px-3 py-2"><time dateTime={consulta.createdAt}>{fechaEc.format(new Date(consulta.createdAt))}</time></td>
                <td className="px-3 py-2">{consulta.profesional ?? '—'}</td>
                <td className="px-3 py-2">{consulta.especialidad ?? '—'}</td>
                {clinico && <>
                  <td className="whitespace-pre-wrap wrap-break-word px-3 py-2">{consulta.motivoConsulta || '—'}</td>
                  <td className="whitespace-pre-wrap wrap-break-word px-3 py-2">{consulta.enfermedadActual || '—'}</td>
                </>}
                <td className="px-3 py-2">{consulta.versiones.length}</td>
                <td className="px-3 py-2">
                  <BotonRegistro entidad="ConsultaHCE" id={consulta.id} titulo={`consulta del ${fechaEc.format(new Date(consulta.createdAt))}`} datos={consulta} />
                </td>
              </tr>)}
            </tbody>
          </table>
        </div>
      ) : <p className="px-3 pb-3 text-sm text-neutral-600">No hay registros en esta sección.</p>}
    </section>
  );
}

function Tabla<T extends Fila>({ titulo, entidad, filas, columnas, contenido }: {
  titulo: string; entidad: string; filas: T[]; columnas: string[]; contenido: (fila: T) => ReactNode[];
}) {
  return (
    <section className="min-w-0 rounded-lg border border-neutral-200 bg-white">
      <h3 className="px-3 py-2 text-sm font-semibold text-neutral-900">{titulo} <span className="font-normal text-neutral-600">({filas.length})</span></h3>
      {filas.length ? (
        <div className="overflow-x-auto">
          <table aria-label={titulo} className="w-full text-left text-sm">
            <thead className="border-y border-neutral-200 bg-neutral-50">
              <tr>{[...columnas, 'Registrado por', 'Última actualización', 'Ver'].map((columna) =>
                <th key={columna} scope="col" className="whitespace-nowrap px-3 py-2 font-semibold">{columna}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {filas.map((fila) => <tr key={fila.id} className="align-top">
                {contenido(fila).map((celda, i) => <td key={columnas[i]} className="whitespace-pre-wrap wrap-break-word px-3 py-2">{celda || '—'}</td>)}
                <td className="min-w-36 px-3 py-2"><DatosEvento evento={fila.registro} /></td>
                <td className="min-w-36 px-3 py-2">{fila.actualizacion ? <DatosEvento evento={fila.actualizacion} /> : 'Sin actualizaciones'}</td>
                <td className="px-3 py-2">
                  <BotonRegistro entidad={entidad} id={fila.id} datos={fila}
                    titulo={`registro de ${titulo.toLowerCase()} del ${fechaEc.format(new Date(fila.registro.fecha))}`} />
                </td>
              </tr>)}
            </tbody>
          </table>
        </div>
      ) : <p className="px-3 pb-3 text-sm text-neutral-600">No hay registros en esta sección.</p>}
    </section>
  );
}

function DatosEvento({ evento }: { evento: Evento }) {
  return <>
    <span className="block font-medium">{evento.autor ?? 'Autor no registrado'}</span>
    <time className="text-xs text-neutral-600" dateTime={evento.fecha}>{fechaEc.format(new Date(evento.fecha))}</time>
  </>;
}
