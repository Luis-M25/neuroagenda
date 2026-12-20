import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

/**
 * Carpeta de los archivos subidos y de los PDF firmados. En producción `UPLOADS_DIR` apunta a la
 * carpeta compartida: así las rutas que se guardan en la base no dependen de la versión desplegada
 * y las versiones antiguas se pueden borrar.
 */
export function raizUploads(): string {
  return resolve(process.env.UPLOADS_DIR || join(process.cwd(), 'uploads'));
}

export function rutaUploads(...partes: string[]): string {
  return join(raizUploads(), ...partes);
}

export function depositoExamenesHce(): string {
  return resolve(process.env.HCE_EXAMENES_BUCKET_DIR ||
    join(homedir(), '.local', 'share', 'neuroagenda', 'buckets', 'hce-examenes'));
}

export function rutaPdfConsulta(consultaId: string): string {
  return rutaUploads('hce', `${consultaId}.pdf`);
}
