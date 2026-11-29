import { toast } from 'sonner';
import { apiClient } from '@/lib/api-client';

export interface EstadoPdfHce {
  pdfPendiente: boolean;
  pdfPrincipalPendiente: boolean;
  pdfDevolucionPendiente: boolean;
}

export function avisarPdfPendiente(consultaId: string, estado: EstadoPdfHce) {
  if (!estado.pdfPendiente) return;
  const documentos = [estado.pdfPrincipalPendiente && 'PDF de historia clínica', estado.pdfDevolucionPendiente && 'PDF de devolución'].filter(Boolean);
  const id = `hce-pdf-${consultaId}`;
  toast.warning(`HCE cerrada. Pendiente: ${documentos.join(' y ') || 'PDF'}.`, {
    id,
    duration: Infinity,
    action: {
      label: 'Reintentar PDF',
      onClick: async () => {
        toast.loading('Generando documentos…', { id });
        try {
          const nuevo = await apiClient<EstadoPdfHce>(`/hce/consulta/${consultaId}/pdf/regenerar`, { method: 'POST' });
          if (nuevo.pdfPendiente) avisarPdfPendiente(consultaId, nuevo);
          else toast.success('Documentos listos para descargar', { id });
        } catch {
          avisarPdfPendiente(consultaId, estado);
        }
      },
    },
  });
}
