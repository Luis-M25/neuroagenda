'use client';

import { useId, useRef, useState } from 'react';
import { EllipsisVertical, Eye, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cantidadConUnidad, cn } from '@/lib/utils';
import { requirePermission } from '@/lib/use-permission';
import { citasApi } from '@/lib/api-client';
import { toast } from 'sonner';
import type { Cita, CitaDerivada } from '@/types/cita';

interface AppointmentActionsProps {
  cita: Cita;
  isRecurrente: boolean;
  isExpanded: boolean;
  derivadas: CitaDerivada[];
  onToggleExpand: () => void;
  onOpenDetail: (c: Cita) => void;
  onOpenModify: (c: Cita) => void;
  onOpenCancel: (c: Cita) => void;
  onReload: () => void;
}

const enfoque = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-800';
const control = cn('min-h-8 gap-1 border-neutral-500 px-1.5 text-neutral-800', enfoque);
const opcion = cn('block min-h-9 w-full rounded-md px-2.5 py-1.5 text-left text-sm hover:bg-neutral-100', enfoque);

export default function AppointmentActions({
  cita, isRecurrente, isExpanded, derivadas, onToggleExpand,
  onOpenDetail, onOpenModify, onOpenCancel, onReload,
}: AppointmentActionsProps) {
  const [menuAbierto, setMenuAbierto] = useState(false);
  const botonMenu = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const cancelada = cita.estado === 'CANCELADA';

  function cerrarMenu() {
    setMenuAbierto(false);
    botonMenu.current?.focus();
  }

  async function liberarHorario() {
    cerrarMenu();
    if (!window.confirm('¿Liberar el horario de esta cita cancelada? El horario quedará disponible para nuevas citas.')) return;
    try {
      await citasApi.liberarHorario(cita.id);
      toast.success('Horario liberado');
      onReload();
    } catch (e: any) { toast.error(e.message); }
  }

  async function cancelarSerie() {
    cerrarMenu();
    if (!requirePermission('cancelarCita')) return;
    const total = derivadas.length;
    if (!window.confirm(total === 1 ? '¿Cancelar la cita de esta serie?' : `¿Cancelar las ${total} citas de esta serie?`)) return;

    const resultados = await Promise.allSettled(derivadas.map(({ id }) => citasApi.updateEstado(id, {
      estado: 'CANCELADA', motivoCancelacion: 'Cancelación masiva', canceladaPor: 'ADMIN',
    })));
    const canceladas = resultados.filter((resultado) => resultado.status === 'fulfilled').length;
    if (canceladas === total) toast.success(cantidadConUnidad(canceladas, 'cita cancelada', 'citas canceladas'));
    else toast.error(`Se cancelaron ${canceladas} de ${total} citas de la serie.`);
    onReload();
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      <Button type="button" variant="outline" size="sm" icon={<Eye size={13} aria-hidden="true" />} className={control}
        onClick={() => onOpenDetail(cita)}>Ver</Button>
      {!isRecurrente && !cancelada && (
        <Button type="button" variant="outline" size="sm" icon={<Pencil size={13} aria-hidden="true" />} className={control}
          onClick={() => { if (requirePermission('editarCita')) onOpenModify(cita); }}>Editar</Button>
      )}
      {(isRecurrente || !cancelada || !cita.slotLiberado) && (
        <div
          className="relative"
          onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setMenuAbierto(false); }}
          onKeyDown={(event) => {
            if (event.key !== 'Escape' || !menuAbierto) return;
            event.stopPropagation();
            cerrarMenu();
          }}
        >
          <button
            ref={botonMenu}
            type="button"
            aria-label="Más acciones"
            aria-expanded={menuAbierto}
            aria-controls={menuAbierto ? menuId : undefined}
            onClick={() => setMenuAbierto((abierto) => !abierto)}
            className={cn('inline-flex items-center rounded-lg border bg-white py-1 text-xs font-medium hover:bg-neutral-50', control)}
          >
            <EllipsisVertical size={13} aria-hidden="true" /> Más
          </button>
          {menuAbierto && (
            <div id={menuId} className="absolute right-0 top-full z-20 mt-1 min-w-40 rounded-lg border border-neutral-200 bg-white p-1 text-left shadow-lg">
              {isRecurrente ? (
                <>
                  <button type="button" className={opcion} onClick={() => { cerrarMenu(); onToggleExpand(); }}>
                    {isExpanded ? 'Ocultar sesiones' : 'Ver sesiones'}
                  </button>
                  <button type="button" className={cn(opcion, 'text-danger-700')} onClick={cancelarSerie}>Cancelar todas las sesiones</button>
                </>
              ) : cancelada ? (
                <button type="button" className={opcion} onClick={liberarHorario}>Liberar horario</button>
              ) : (
                <button type="button" className={cn(opcion, 'text-danger-700')}
                  onClick={() => { cerrarMenu(); if (requirePermission('cancelarCita')) onOpenCancel(cita); }}>Cancelar cita</button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
