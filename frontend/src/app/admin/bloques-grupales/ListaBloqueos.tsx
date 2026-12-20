'use client';

import { Calendar, CheckCircle2, Clock, Edit3, RotateCcw, Users } from 'lucide-react';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { nombreVisible } from '@/lib/nombres-persona';
import { formatDate } from '@/lib/utils';
import type { BloqueoGrupal } from '@/types/api';
import { hoy } from '../hooks/cambio-estado';

interface Props {
  bloqueos: BloqueoGrupal[];
  onEditar: (bloqueo: BloqueoGrupal) => void;
  onReactivar: (bloqueo: BloqueoGrupal) => void;
}

export function ListaBloqueos({ bloqueos, onEditar, onReactivar }: Props) {
  if (bloqueos.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-neutral-100 p-12 text-center">
        <Clock className="w-12 h-12 text-neutral-300 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-neutral-900 mb-1">No hay bloqueos grupales</h3>
        <p className="text-neutral-500">Cree un bloqueo grupal para restringir la disponibilidad de varios especialistas</p>
      </div>
    );
  }

  const fechaHoy = hoy();
  return (
    <div className="space-y-4">
      {bloqueos.map((b) => {
        const finalizado = !!b.fechaFin && b.fechaFin.slice(0, 10) < fechaHoy;
        return (
          <article key={b.id} aria-label={b.nombre} className="bg-white rounded-xl border border-neutral-100 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-2">
                <h3 className="font-semibold text-neutral-900 text-lg">{b.nombre}</h3>
                {b.descripcion && <p className="text-neutral-600 text-sm">{b.descripcion}</p>}
                <div className="flex flex-wrap items-center gap-4 text-sm text-neutral-500">
                  <span className="flex items-center gap-1"><Calendar size={14} /> Inicio: {formatDate(b.fechaInicio)}</span>
                  {b.fechaFin
                    ? <span className="flex items-center gap-1"><Calendar size={14} /> Fin: {formatDate(b.fechaFin)}</span>
                    : <span className="flex items-center gap-1 text-purple-600 font-medium">Indefinido</span>}
                </div>
                <div className="flex items-center gap-1 flex-wrap">
                  <Users size={14} className="text-neutral-400" />
                  {b.especialistas?.map((e: any) => (
                    <span key={e.especialista?.id || e.id} className="inline-flex items-center gap-1 px-2 py-0.5 bg-primary-100 text-primary-700 rounded-full text-xs font-medium">
                      {nombreVisible(e.especialista || e)}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={finalizado
                  ? 'text-xs text-neutral-600 bg-neutral-100 px-2 py-1 rounded-full font-medium'
                  : 'flex items-center gap-1 text-xs text-success-600 bg-success-50 px-2 py-1 rounded-full font-medium'}>
                  {finalizado ? 'Finalizado' : <><CheckCircle2 size={12} /> Activo</>}
                </span>
                <button onClick={() => onEditar(b)} className="p-1.5 hover:bg-neutral-100 rounded-lg text-neutral-400 hover:text-neutral-600 transition-colors" title="Editar" aria-label="Editar">
                  <Edit3 size={16} />
                </button>
                <button onClick={() => onReactivar(b)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-success-50 px-3 py-1.5 text-xs font-medium text-success-700 hover:bg-success-100">
                  <RotateCcw size={14} /> Reactivar
                </button>
                <BotonRegistro entidad="BloqueoGrupal" id={b.id} titulo={`bloqueo ${b.nombre}`} datos={b} />
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}
