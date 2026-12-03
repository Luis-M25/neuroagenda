'use client';

import { useState } from 'react';
import { citasApi } from '@/lib/api-client';
import { toast } from 'sonner';
import { formatDateEs, toDateInputValue } from '@/lib/utils';
import { CitaCalendarPicker } from '../../components/CitaCalendarPicker';
import { Button } from '@/components/ui/button';
import { X } from 'lucide-react';
import { TextoArea } from '@/components/forms/CampoConContador';

interface ModificarCitaModalProps {
  cita: any;
  onClose: () => void;
  onSuccess: () => void;
}

export function ModificarCitaModal({ cita, onClose, onSuccess }: ModificarCitaModalProps) {
  const [fecha, setFecha] = useState(toDateInputValue(cita.fecha));
  const [horaInicio, setHoraInicio] = useState(cita.horaInicio || '');
  const [horaFin, setHoraFin] = useState(cita.horaFin || '');
  const [notas, setNotas] = useState(cita.notasModificacion || '');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!horaInicio || !horaFin) {
      toast.error('Selecciona un horario disponible');
      return;
    }
    setSaving(true);
    try {
      await citasApi.update(cita.id, {
        fecha,
        horaInicio,
        horaFin,
        notasModificacion: notas.trim() || `Cambio de fecha/horario`,
      });
      toast.success('Cita modificada');
      onSuccess();
      onClose();
    } catch (e: any) {
      toast.error(e.message || 'No se pudo modificar la cita');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-10 pb-10 overflow-y-auto bg-black/50">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 animate-scale-in">
        <div className="flex items-start justify-between gap-4 p-6 border-b">
          <div>
            <h2 className="text-lg font-bold text-neutral-900">Modificar Cita</h2>
            <p className="text-sm text-neutral-500">
              {cita.paciente?.nombres} {cita.paciente?.apellidos} · {cita.especialidad || '-'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-2 hover:bg-neutral-100 rounded-lg text-neutral-400">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-neutral-500">
            Cita actual: {formatDateEs(toDateInputValue(cita.fecha))} · {cita.horaInicio} - {cita.horaFin}
          </p>

          <CitaCalendarPicker
            especialistaId={cita.especialistaId || cita.especialista?.id}
            pacienteId={cita.pacienteId}
            fecha={fecha}
            horaInicio={horaInicio}
            onFechaChange={setFecha}
            onHorarioChange={(inicio, fin) => { setHoraInicio(inicio); setHoraFin(fin); }}
          />

          <div>
            <label htmlFor="notas-modificacion" className="block text-sm font-medium text-neutral-700 mb-1">
              Notas de modificación
            </label>
            <TextoArea
              id="notas-modificacion"
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              rows={2}
              className="w-full border rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="Razón del cambio..."
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 p-6 border-t">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={submit} disabled={saving}>
            {saving ? 'Guardando...' : 'Guardar Cambios'}
          </Button>
        </div>
      </div>
    </div>
  );
}
