import { useState, useCallback, useRef } from 'react';
import { citasApi } from '@/lib/api-client';
import { toast } from 'sonner';

export function useCitaDetail() {
  const [showDetail, setShowDetail] = useState<any>(null);
  const solicitud = useRef(0);

  /** Abre el detalle con la cita completa y la devuelve (o `null` si no se pudo cargar). */
  const openDetail = useCallback(async (cita: any) => {
    const idSolicitud = ++solicitud.current;
    try {
      const full = await citasApi.getById(cita.id);
      if (idSolicitud !== solicitud.current) return null;
      setShowDetail(full);
      return full;
    } catch (e: any) {
      if (idSolicitud === solicitud.current) toast.error(e.message);
      return null;
    }
  }, []);

  const closeDetail = useCallback(() => {
    solicitud.current++;
    setShowDetail(null);
  }, []);

  return {
    showDetail,
    openDetail,
    closeDetail,
  };
}
