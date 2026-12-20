'use client';

import { Fragment } from 'react';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { cn, etiquetaEstadoCita, getEstadoCitaColor, formatDate } from '@/lib/utils';
import { ChevronRight, CalendarClock, Eye, XCircle, Unlock, UserX, RotateCcw } from 'lucide-react';
import { requirePermission } from '@/lib/use-permission';
import AppointmentActions from './AppointmentActions';
import { citasApi } from '@/lib/api-client';
import { toast } from 'sonner';
import type { Cita, CitaDerivada } from '@/types/cita';
import { confirmar } from '@/components/ui/confirmar';
import { nombreVisible } from '@/lib/nombres-persona';

interface AppointmentRowProps {
  cita: Cita;
  fechaVisible: string;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onOpenDetail: (c: Cita | CitaDerivada) => void;
  onOpenModify: (c: Cita | CitaDerivada) => void;
  onOpenCancel: (c: Cita | CitaDerivada) => void;
  onReload: () => void;
}

export default function AppointmentRow({
  cita, fechaVisible, isExpanded, onToggleExpand, onOpenDetail, onOpenModify, onOpenCancel, onReload,
}: AppointmentRowProps) {
  const derivadas = cita.citasDerivadas ?? [];
  const isRecurrente = !!cita.esRecurrente && derivadas.length > 0;
  const atendidas = derivadas.filter((d) => d.estado === 'ATENDIDA').length;
  const canceladas = derivadas.filter((d) => d.estado === 'CANCELADA').length;

  const handleNoAsistio = async (c: CitaDerivada) => {
    if (!await confirmar({ titulo: '¿Registrar la inasistencia a esta cita?', mensaje: 'La inasistencia cuenta para el bloqueo del paciente.', confirmar: 'Registrar inasistencia', peligro: true })) return;
    try {
      await citasApi.updateEstado(c.id, { estado: 'NO_ASISTIO' });
      toast.success('Cita marcada como no asistió');
      onReload();
    } catch (e: any) { toast.error(e.message); }
  };

  const handleLiberarHorario = async (c: CitaDerivada) => {
    if (!await confirmar({ titulo: '¿Liberar el horario de esta cita cancelada?', mensaje: 'El horario quedará disponible para nuevas citas.', confirmar: 'Liberar horario' })) return;
    try {
      await citasApi.liberarHorario(c.id);
      toast.success('Horario liberado');
      onReload();
    } catch (e: any) { toast.error(e.message); }
  };

  return (
    <Fragment>
      <tr
        role="row"
        className="cursor-pointer border-b border-neutral-100 last:border-b-0 hover:bg-neutral-50"
        onClick={() => onOpenDetail(cita)}
      >
        <td role="cell" data-label="Paciente" className="px-3 py-1.5">
          <div className="flex min-w-0 items-center gap-1.5">
            {cita.citaOrigenId && <span className="shrink-0 rounded bg-purple-50 px-1 text-xs text-purple-700" aria-label="Cita de una serie">↳</span>}
            {isRecurrente && (
              <button type="button" onClick={(e) => { e.stopPropagation(); onToggleExpand(); }}
                aria-label={isExpanded ? 'Ocultar sesiones' : 'Mostrar sesiones'} aria-expanded={isExpanded}
                className="grid size-7 shrink-0 place-items-center rounded hover:bg-neutral-100">
                <ChevronRight size={14} className={cn('text-neutral-700', isExpanded && 'rotate-90')} />
              </button>
            )}
            <div className="min-w-0">
              <div className="font-medium text-neutral-900">
                {cita.paciente ? nombreVisible(cita.paciente) : '—'}
              </div>
              {cita.paciente?.numeroIdentificacion && (
                <div className="text-xs tabular-nums text-neutral-700">{cita.paciente.numeroIdentificacion}</div>
              )}
            </div>
          </div>
        </td>
        <td role="cell" data-label="Especialidad / Especialista" className="px-3 py-1.5">
          <div className="font-medium text-neutral-900">{cita.especialidad || '—'}</div>
          {cita.especialista && (
            <div className="text-xs text-neutral-700">{nombreVisible(cita.especialista)}</div>
          )}
        </td>
        <td role="cell" data-label="Fecha y hora" className="px-3 py-1.5 tabular-nums text-neutral-800">
          {fechaVisible}{cita.horaInicio && <>, <span className="whitespace-nowrap">{cita.horaInicio}</span></>}
        </td>
        <td role="cell" data-label="Consultorio" className="px-3 py-1.5 text-neutral-800">
          {cita.lugar || '—'}
        </td>
        <td role="cell" data-label="Estado" className="px-3 py-1.5">
          <div className="flex flex-wrap items-center gap-1">
            <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', getEstadoCitaColor(cita.estado))}>
              {etiquetaEstadoCita(cita.estado)}
            </span>
            {isRecurrente && <span className="text-xs text-purple-700">{atendidas}/{derivadas.length} sesiones</span>}
            {isRecurrente && canceladas > 0 && <span className="text-xs text-danger-700">{canceladas} cancel.</span>}
            {cita.citaReagendadaId && <span className="flex items-center gap-0.5 text-xs text-purple-700"><RotateCcw size={10} /> Reagendada</span>}
            {cita.notasModificacion && <span className="flex items-center gap-0.5 text-xs text-warning-800"><RotateCcw size={10} /> Modificada</span>}
          </div>
        </td>
        <td role="cell" data-wide="" className="px-3 py-1.5 text-right" onClick={(e) => e.stopPropagation()}>
          <AppointmentActions
            cita={cita}
            isRecurrente={isRecurrente}
            isExpanded={isExpanded}
            derivadas={derivadas}
            onToggleExpand={onToggleExpand}
            onOpenDetail={onOpenDetail}
            onOpenModify={onOpenModify}
            onOpenCancel={onOpenCancel}
            onReload={onReload}
          />
          <BotonRegistro entidad="Cita" id={cita.id} titulo={`cita del ${fechaVisible}`} datos={cita} />
        </td>
      </tr>
      {isRecurrente && isExpanded && (
        <tr role="row">
          <td role="cell" data-wide="" colSpan={6} className="p-0 bg-purple-50/30">
            <div className="space-y-2 px-2 py-3 sm:px-6 sm:py-4">
              <p className="text-xs font-semibold text-purple-700 mb-2">Citas derivadas — acciones individuales</p>
              {derivadas.map((d) => (
                <div key={d.id} className={cn(
                   'flex flex-wrap items-center gap-2 px-3 py-2 rounded-lg border text-sm',
                  d.estado === 'ATENDIDA' ? 'bg-success-50 border-success-200' :
                  d.estado === 'CANCELADA' ? 'bg-danger-50 border-danger-200' :
                  d.estado === 'NO_ASISTIO' ? 'bg-orange-50 border-orange-200' :
                  'bg-white border-neutral-200'
                )}>
                   <div className="flex flex-1 flex-wrap items-center gap-x-4 gap-y-1">
                    <span className="font-semibold text-neutral-800 min-w-[90px]">{formatDate(d.fecha)}</span>
                    <span className="text-neutral-600 min-w-[60px]">{d.horaInicio}</span>
                    <span className={cn(
                      'px-2 py-0.5 rounded-full text-xs font-medium',
                      d.estado === 'ATENDIDA' ? 'bg-success-100 text-success-700' :
                      d.estado === 'CANCELADA' ? 'bg-danger-100 text-danger-600' :
                      d.estado === 'NO_ASISTIO' ? 'bg-orange-100 text-orange-600' :
                      'bg-purple-100 text-purple-700'
                    )}>
                      {etiquetaEstadoCita(d.estado)}
                    </span>
                    {d.notasModificacion && <span className="px-1 py-0.5 rounded text-[10px] font-medium bg-warning-100 text-warning-700 flex items-center gap-0.5"><RotateCcw size={8} /> Modificada</span>}
                  </div>
                  <div className="flex items-center gap-1">
                    {d.estado !== 'CANCELADA' ? (
                      <>
                        <button onClick={() => { if (!requirePermission('editar_cita')) return; onOpenModify(d); }} className="p-1.5 text-warning-600 hover:bg-warning-100 rounded" title="Reagendar"><CalendarClock size={14} /></button>
                        <button onClick={() => { if (!requirePermission('cancelar_cita')) return; onOpenCancel(d); }} className="p-1.5 text-danger-600 hover:bg-danger-100 rounded" title="Cancelar"><XCircle size={14} /></button>
                        <button onClick={() => handleNoAsistio(d)} className="p-1.5 text-orange-600 hover:bg-orange-100 rounded" title="Registrar inasistencia"><UserX size={14} /></button>
                      </>
                    ) : (
                      !d.slotLiberado && (
                        <button onClick={() => handleLiberarHorario(d)} className="p-1.5 text-success-600 hover:bg-success-100 rounded" title="Liberar horario"><Unlock size={14} /></button>
                      )
                    )}
                    <button onClick={() => onOpenDetail(d)} className="p-1.5 text-neutral-600 hover:bg-neutral-100 rounded" title="Detalle"><Eye size={14} /></button>
                    <BotonRegistro entidad="Cita" id={d.id} titulo={`cita derivada del ${formatDate(d.fecha)}`} datos={d} />
                  </div>
                </div>
              ))}
            </div>
          </td>
        </tr>
      )}
    </Fragment>
  );
}
