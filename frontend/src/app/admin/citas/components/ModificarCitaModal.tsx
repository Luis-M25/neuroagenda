'use client';

import { useState } from 'react';
import { citasApi } from '@/lib/api-client';
import { toast } from 'sonner';
import { formatDateEs, toDateInputValue } from '@/lib/utils';
import { CitaCalendarPicker } from '../../components/CitaCalendarPicker';
import { Button } from '@/components/ui/button';
import { DialogoModal } from '@/components/ui/dialogo-modal';
import { X } from 'lucide-react';
import { TextoArea } from '@/components/forms/CampoConContador';
import { nombreVisible } from '@/lib/nombres-persona';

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
  const [error, setError] = useState('');

  const submit = async () => {
    if (!horaInicio || !horaFin) {
      setError('Seleccione un horario disponible');
      return;
    }
    setError('');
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
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo modificar la cita');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DialogoModal tituloId="modificar-cita-titulo" onClose={onClose} className="max-w-lg rounded-2xl">
        <div className="flex items-start justify-between gap-4 p-6 border-b">
          <div>
            <h2 id="modificar-cita-titulo" className="text-lg font-bold text-neutral-900">Modificar cita</h2>
            <p className="text-sm text-neutral-600">
              {nombreVisible(cita.paciente ?? {})} · {cita.especialidad || '-'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="p-2 hover:bg-neutral-100 rounded-lg text-neutral-400">
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <p className="text-xs text-neutral-600">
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
              className="w-full border rounded-lg px-3 py-2 text-sm outline-hidden focus:ring-2 focus:ring-primary-500"
              placeholder="Razón del cambio..."
            />
          </div>
        </div>

        {error && <p role="alert" className="px-6 pb-3 text-sm text-danger-700">{error}</p>}
        <div className="flex flex-wrap items-center justify-end gap-3 p-6 border-t">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button onClick={submit} disabled={saving} className="bg-primary-800 hover:bg-primary-900">
            {saving ? 'Guardando...' : 'Guardar Cambios'}
          </Button>
        </div>
    </DialogoModal>
  );
}
