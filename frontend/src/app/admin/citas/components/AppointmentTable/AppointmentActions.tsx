'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { cn, getEstadoCitaColor, formatDate, ESTADOS_CITA } from '@/lib/utils';
import {
  ChevronRight, CalendarDays, Eye, CalendarX,
  CalendarClock, XCircle, Unlock, UserX,
} from 'lucide-react';
import { requirePermission } from '@/lib/use-permission';
import { citasApi } from '@/lib/api-client';
import { toast } from 'sonner';

interface AppointmentActionsProps {
  cita: any;
  isRecurrente: boolean;
  derivadas: any[];
  onOpenDetail: (c: any) => void;
  onOpenModify: (c: any) => void;
  onOpenCancel: (c: any) => void;
  onReload: () => void;
}

export default function AppointmentActions({
  cita, isRecurrente, derivadas,
  onOpenDetail, onOpenModify, onOpenCancel, onReload,
}: AppointmentActionsProps) {
  const router = useRouter();
  const handleNoAsistio = async (c: any) => {
    if (!window.confirm('¿Registrar la inasistencia a esta cita?')) return;
    try {
      await citasApi.updateEstado(c.id, { estado: 'NO_ASISTIO' });
      toast.success('Cita marcada como no asistió');
      onReload();
    } catch (e: any) { toast.error(e.message); }
  };

  const handleLiberarHorario = async (c: any) => {
    if (!window.confirm('¿Liberar el horario de esta cita cancelada? El horario quedará disponible para nuevas citas.')) return;
    try {
      await citasApi.liberarHorario(c.id);
      toast.success('Horario liberado');
      onReload();
    } catch (e: any) { toast.error(e.message); }
  };

  if (isRecurrente) {
    return (
      <div className="flex items-center justify-end gap-0.5">
        <button onClick={() => router.push(`/admin/citas?recurrenteId=${cita.id}`)} className="p-1.5 text-purple-600 hover:bg-purple-50 rounded-lg" title="Ver citas recurrentes"><CalendarDays size={15} /></button>
        <button onClick={() => onOpenDetail(cita)} className="p-1.5 text-neutral-500 hover:bg-neutral-100 rounded-lg" title="Detalle"><Eye size={15} /></button>
        <button
          onClick={() => {
            const n = derivadas.length;
            if (!window.confirm(n === 1 ? '¿Cancelar la cita de esta serie?' : `¿Cancelar las ${n} citas de esta serie?`)) return;
            Promise.all(derivadas.map((d: any) => citasApi.updateEstado(d.id, { estado: 'CANCELADA', motivoCancelacion: 'Cancelación masiva', canceladaPor: 'ADMIN' }).catch((e) => console.error('Error cancelando cita:', e))))
              .then(() => { toast.success(`${n} citas canceladas`); onReload(); })
              .catch(() => toast.error('Error al cancelar'));
          }}
          className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg" title="Cancelar todas las sesiones"
        ><CalendarX size={15} /></button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-end gap-0.5">
      {cita.estado !== 'CANCELADA' ? (
        <>
          <button onClick={() => { if (!requirePermission('editarCita')) return; onOpenModify(cita); }} className="p-1.5 text-amber-600 hover:bg-amber-50 rounded-lg" title="Reagendar cita"><CalendarClock size={15} /></button>
          <button onClick={() => { if (!requirePermission('cancelarCita')) return; onOpenCancel(cita); }} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg" title="Cancelar"><XCircle size={15} /></button>
        </>
      ) : (
        !cita.slotLiberado && (
          <button onClick={() => handleLiberarHorario(cita)} className="p-1.5 text-green-600 hover:bg-green-50 rounded-lg" title="Liberar horario"><Unlock size={15} /></button>
        )
      )}
      <button onClick={() => onOpenDetail(cita)} className="p-1.5 text-neutral-500 hover:bg-neutral-100 rounded-lg" title="Ver detalle"><Eye size={15} /></button>
    </div>
  );
}
