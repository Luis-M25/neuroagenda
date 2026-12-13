import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

export function depositoExamenesHce(): string {
  return resolve(process.env.HCE_EXAMENES_BUCKET_DIR ||
    join(homedir(), '.local', 'share', 'neuroagenda', 'buckets', 'hce-examenes'));
}

export function rutaPdfConsulta(consultaId: string): string {
  return join(process.cwd(), 'uploads', 'hce', `${consultaId}.pdf`);
}
