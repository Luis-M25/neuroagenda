import { authenticatedFetch } from './client';

export async function descargarPdfAutenticado(path: string, filename: string) {
  const res = await authenticatedFetch(path);
  if (!res.ok) {
    const error = await res.json().catch(() => null);
    throw new Error(error?.message || 'No se pudo descargar el PDF');
  }

  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
