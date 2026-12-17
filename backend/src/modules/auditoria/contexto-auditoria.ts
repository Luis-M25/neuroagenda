import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

/** Lo que se sabe de la petición en curso mientras se atiende una modificación. */
export interface ContextoAuditoria {
  actor: { correo?: string; rol?: string };
  ip?: string;
  userAgent?: string;
  /** Ids de los registros de auditoría escritos durante la petición. */
  registros: string[];
}

export const contextoAuditoria = new AsyncLocalStorage<ContextoAuditoria>();

/**
 * Toda escritura en `Auditoria` pasa por aquí: deja constancia de que la petición ya quedó
 * registrada y conserva el correo y el rol de quien actuó, que no se pierden si la cuenta se borra.
 * Es síncrona para poder usarla también dentro de `$transaction([...])`.
 */
export function prepararRegistro<T extends { detalle?: string | null; ipAddress?: string | null; userAgent?: string | null }>(data: T): T {
  const contexto = contextoAuditoria.getStore();
  if (!contexto) return data;
  const id = randomUUID();
  contexto.registros.push(id);
  return {
    ...data,
    id,
    detalle: conActor(data.detalle, contexto.actor),
    ipAddress: data.ipAddress ?? contexto.ip,
    userAgent: data.userAgent ?? contexto.userAgent,
  };
}

export function conActor(detalle: string | null | undefined, actor: ContextoAuditoria['actor']) {
  const previo: unknown = detalle ? JSON.parse(detalle) : {};
  if (typeof previo !== 'object' || previo === null || Array.isArray(previo)) return detalle;
  return JSON.stringify({ ...previo, actor });
}
