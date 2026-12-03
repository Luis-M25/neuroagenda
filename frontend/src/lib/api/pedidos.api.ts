import { apiClient, authenticatedFetch } from '@/lib/api/client';

export interface PedidoExamen {
  id: string;
  consultaId: string;
  tipo: string;
  descripcion: string;
  urgente: boolean;
  estado: string;
  resultadoUrl?: string | null;
  createdAt?: string;
}

export interface ActualizarPedido {
  estado?: 'PENDIENTE' | 'REALIZADO' | 'ANULADO';
  resultadoUrl?: string;
}

async function descargarArchivo(path: string, filename: string): Promise<void> {
  const res = await authenticatedFetch(path);
  if (!res.ok) {
    const error = await res.json().catch(() => null);
    throw new Error(error?.message || 'No se pudo descargar el archivo');
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const pedidosApi = {
  crear: (consultaId: string, data: { tipo: string; descripcion: string; urgente?: boolean }) =>
    apiClient<PedidoExamen>(`/hce/consulta/${consultaId}/pedido`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  eliminar: (id: string) => apiClient<void>(`/hce/pedido/${id}`, { method: 'DELETE' }),

  actualizarResultado: (id: string, data: ActualizarPedido) =>
    apiClient<PedidoExamen>(`/hce/pedido/${id}/resultado`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  subirResultado: (id: string, archivo: File) => {
    const form = new FormData();
    form.append('archivo', archivo);
    return apiClient<PedidoExamen>(`/hce/pedido/${id}/resultado/archivo`, {
      method: 'POST',
      body: form,
    });
  },

  descargarOrdenPdf: (id: string) => descargarArchivo(`/hce/pedido/${id}/orden/pdf`, `orden-${id}.pdf`),

  descargarResultado: (id: string, nombre = 'resultado') =>
    descargarArchivo(`/hce/pedido/${id}/resultado`, nombre),
};
