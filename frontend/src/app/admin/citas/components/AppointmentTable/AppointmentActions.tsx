'use client';

import { Eye, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cantidadConUnidad } from '@/lib/utils';
import { requirePermission } from '@/lib/use-permission';
import { citasApi } from '@/lib/api-client';
import { toast } from 'sonner';
import type { Cita, CitaDerivada } from '@/types/cita';
import { accionTabla, MasAccionesTabla } from '../../../components/MasAccionesTabla';
import { confirmar } from '@/components/ui/confirmar';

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

export default function AppointmentActions({
  cita, isRecurrente, isExpanded, derivadas, onToggleExpand,
  onOpenDetail, onOpenModify, onOpenCancel, onReload,
}: AppointmentActionsProps) {
  const cancelada = cita.estado === 'CANCELADA';

  async function liberarHorario() {
    if (!await confirmar({ titulo: '¿Liberar el horario de esta cita cancelada?', mensaje: 'El horario quedará disponible para nuevas citas.', confirmar: 'Liberar horario' })) return;
    try {
      await citasApi.liberarHorario(cita.id);
      toast.success('Horario liberado');
      onReload();
    } catch (e: any) { toast.error(e.message); }
  }

  async function cancelarSerie() {
    if (!requirePermission('cancelar_cita')) return;
    const total = derivadas.length;
    if (!await confirmar({ titulo: total === 1 ? '¿Cancelar la cita de esta serie?' : `¿Cancelar las ${total} citas de esta serie?`, confirmar: total === 1 ? 'Cancelar cita' : 'Cancelar citas', cancelar: 'Volver', peligro: true })) return;

    const resultados = await Promise.allSettled(derivadas.map(({ id }) => citasApi.updateEstado(id, {
      estado: 'CANCELADA', motivoCancelacion: 'Cancelación masiva', canceladaPor: 'ADMIN',
    })));
    const canceladas = resultados.filter((resultado) => resultado.status === 'fulfilled').length;
    if (canceladas === total) toast.success(cantidadConUnidad(canceladas, 'cita cancelada', 'citas canceladas'));
    else toast.error(`Se cancelaron ${canceladas} de ${total} citas de la serie.`);
    onReload();
  }

  const opciones = isRecurrente ? [
    { etiqueta: isExpanded ? 'Ocultar sesiones' : 'Ver sesiones', onClick: onToggleExpand },
    { etiqueta: 'Cancelar todas las sesiones', onClick: cancelarSerie, peligrosa: true },
  ] : cancelada ? (cita.slotLiberado ? [] : [
    { etiqueta: 'Liberar horario', onClick: liberarHorario },
  ]) : [
    { etiqueta: 'Cancelar cita', peligrosa: true, onClick: () => { if (requirePermission('cancelar_cita')) onOpenCancel(cita); } },
  ];

  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      <Button type="button" variant="outline" size="sm" icon={<Eye size={13} aria-hidden="true" />} className={accionTabla}
        onClick={() => onOpenDetail(cita)}>Ver</Button>
      {!isRecurrente && !cancelada && (
        <Button type="button" variant="outline" size="sm" icon={<Pencil size={13} aria-hidden="true" />} className={accionTabla}
          onClick={() => { if (requirePermission('editar_cita')) onOpenModify(cita); }}>Editar</Button>
      )}
      <MasAccionesTabla opciones={opciones} />
    </div>
  );
}
