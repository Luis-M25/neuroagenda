'use client';

import { useId, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Eye, X } from 'lucide-react';
import { DialogoModal } from '@/components/ui/dialogo-modal';
import { useCarga } from '@/hooks/useCarga';
import { registrosApi } from '@/lib/api/auditoria.api';
import { getServerSession, getSession, subscribeToSession } from '@/lib/session';
import { cn } from '@/lib/utils';
import type { DatosRegistro, EventoAuditoria } from '@/types/auditoria';
import { EventoRegistro } from './EventoRegistro';
import { ListaDatos } from './ListaDatos';

const ADMINISTRATIVOS = ['ADMIN', 'ADMISION_PRINCIPAL', 'ADMISION'];
const ALTA = /^(CREAR|REGISTRAR|AGREGAR|EMITIR|SUBIR)_/;

export interface PropsRegistro {
  /** Nombre del modelo en la base (p. ej. `Alergia`); sin él no hay historial. */
  entidad?: string;
  id?: string | null;
  /** Qué se abre: es el nombre accesible del botón y el título del diálogo. */
  titulo: string;
  /** Lo que la pantalla ya tiene de este registro. */
  datos?: object | null;
}

/** Botón del ojo: abre todos los datos del registro y, a las cuentas administrativas, su historial. */
export function BotonRegistro({ className, ...registro }: PropsRegistro & { className?: string }) {
  const [abierto, setAbierto] = useState(false);
  const tituloId = useId();

  return (
    // El botón puede ir dentro de filas o tarjetas que reaccionan al clic.
    <span className="inline-block whitespace-normal text-left font-normal normal-case" onClick={(evento) => evento.stopPropagation()}>
      <button type="button" aria-haspopup="dialog" aria-label={`Ver ${registro.titulo}`} title="Ver todo"
        onClick={() => setAbierto(true)}
        className={cn('inline-flex size-8 items-center justify-center rounded-md text-primary-800 hover:bg-primary-50 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-800', className)}>
        <Eye size={17} aria-hidden="true" />
      </button>
      {/* En un portal: el botón puede estar en un párrafo o en una celda, donde no cabe un diálogo. */}
      {abierto && createPortal(
        <DialogoModal tituloId={tituloId} onClose={() => setAbierto(false)} className="max-w-2xl">
          <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-neutral-200 bg-white px-4 py-3">
            <h2 id={tituloId} className="min-w-0 wrap-anywhere text-base font-bold text-neutral-900">{registro.titulo}</h2>
            <button type="button" aria-label="Cerrar" onClick={() => setAbierto(false)}
              className="rounded-md p-1.5 text-neutral-700 hover:bg-neutral-100"><X size={18} aria-hidden="true" /></button>
          </div>
          <div className="space-y-4 p-4 text-sm text-neutral-900"><Contenido {...registro} /></div>
        </DialogoModal>,
        document.body,
      )}
    </span>
  );
}

function Contenido({ entidad, id, datos }: PropsRegistro) {
  const { user } = useSyncExternalStore(subscribeToSession, getSession, getServerSession);
  const administrativo = [user?.rol, ...(user?.roles ?? [])].some((rol) => ADMINISTRATIVOS.includes(rol ?? ''));
  const conHistorial = administrativo && !!entidad && !!id;
  const { datos: historial, error, cargando, recargar } = useCarga(conHistorial ? `registro:${entidad}:${id}` : null,
    (senal) => registrosApi.registro(entidad!, id!, senal));
  const completos = { ...(datos as DatosRegistro | null), ...historial?.datos };

  return (
    <>
      <section aria-label="Datos del registro">
        <h3 className="mb-1 font-semibold">Datos</h3>
        {Object.keys(completos).length
          ? <ListaDatos datos={completos} conAutoria={administrativo} />
          : <p className="text-neutral-600">{cargando && conHistorial ? 'Consultando…' : 'No hay datos vigentes que mostrar.'}</p>}
      </section>
      {conHistorial && (
        <section aria-label="Historial de cambios" className="border-t border-neutral-200 pt-3">
          <h3 className="mb-2 font-semibold">Historial</h3>
          {error ? (
            <p role="alert">No se pudo cargar el historial. <button type="button" onClick={recargar} className="font-semibold text-primary-800 underline">Reintentar</button></p>
          ) : !historial ? <p role="status">Consultando el historial…</p>
            : <Eventos eventos={historial.eventos} id={id!} />}
        </section>
      )}
    </>
  );
}

function Eventos({ eventos, id }: { eventos: EventoAuditoria[]; id: string }) {
  const tieneAlta = eventos.some((evento) => ALTA.test(evento.accion) && evento.entidadId === id);
  return (
    <>
      {!tieneAlta && (
        <p className="mb-2 text-neutral-600">No hay anotación de su creación: es anterior al registro de auditoría o se creó junto con otro registro.</p>
      )}
      <ol className="space-y-2">{eventos.map((evento) => <li key={evento.id}><EventoRegistro evento={evento} /></li>)}</ol>
    </>
  );
}
