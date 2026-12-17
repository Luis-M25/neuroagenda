'use client';

import { useState } from 'react';
import { citasApi } from '@/lib/api-client';
import { toast } from 'sonner';
import { formatDateEs, toDateInputValue } from '@/lib/utils';
import { CitaCalendarPicker } from './CitaCalendarPicker';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';
import { nombreVisible } from '@/lib/nombres-persona';

interface ReagendarModalProps {
  cita: any;
  onClose: () => void;
  onSuccess: () => void;
}

export function ReagendarModal({ cita, onClose, onSuccess }: ReagendarModalProps) {
  const [fecha, setFecha] = useState(toDateInputValue(cita.fecha));
  const [horaInicio, setHoraInicio] = useState('');
  const [horaFin, setHoraFin] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!horaInicio || !horaFin) {
      toast.error('Seleccione un horario disponible');
      return;
    }
    setSaving(true);
    try {
      await citasApi.reagendar(cita.id, { fecha, horaInicio, horaFin });
      toast.success('Cita reagendada');
      onSuccess();
      onClose();
    } catch (e: any) {
      toast.error(e.message || 'No se pudo reagendar');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40 backdrop-blur-xs animate-fade-in" />
      <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-4 animate-scale-in" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-neutral-900">Reagendar cita</h3>
            <p className="text-sm text-neutral-500">
              {nombreVisible(cita.paciente ?? {})} · {cita.horaInicio} - {cita.horaFin}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-600">
            <X size={18} />
          </button>
        </div>

        <p className="text-xs text-neutral-500">Cita actual: {formatDateEs(toDateInputValue(cita.fecha))} · {cita.horaInicio} - {cita.horaFin}</p>

        <CitaCalendarPicker
          especialistaId={cita.especialistaId || cita.especialista?.id}
          pacienteId={cita.pacienteId}
          fecha={fecha}
          horaInicio={horaInicio}
          onFechaChange={setFecha}
          onHorarioChange={(inicio, fin) => { setHoraInicio(inicio); setHoraFin(fin); }}
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? 'Guardando...' : 'Guardar'}
          </Button>
        </div>
      </div>
    </div>
  );
}
