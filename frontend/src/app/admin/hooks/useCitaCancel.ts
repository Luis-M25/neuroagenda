import { useState, useCallback } from 'react';
import { citasApi } from '@/lib/api-client';
import { toast } from 'sonner';

/** Cita que se va a cancelar. El motivo se pide en `CancelarCitaModal` y es obligatorio. */
export function useCitaCancel() {
  const [showCancel, setShowCancel] = useState<any>(null);

  const openCancel = useCallback((cita: any) => setShowCancel(cita), []);
  const closeCancel = useCallback(() => setShowCancel(null), []);

  const handleCancel = useCallback(async (motivo: string, onSuccess?: () => void) => {
    if (!showCancel) return;
    try {
      await citasApi.updateEstado(showCancel.id, { estado: 'CANCELADA', motivoCancelacion: motivo });
      toast.success('Cita cancelada');
      closeCancel();
      onSuccess?.();
    } catch (e: any) {
      toast.error(e.message);
    }
  }, [showCancel, closeCancel]);

  return { showCancel, openCancel, closeCancel, handleCancel };
}
