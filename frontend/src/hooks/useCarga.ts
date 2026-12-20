'use client';

import { useCallback, useEffect, useEffectEvent, useState } from 'react';

/** Respuesta de la última petición resuelta. */
interface Resultado<T> {
  clave: string;
  revision: number;
  error: Error | undefined;
  /** Últimos datos correctos y clave a la que pertenecen (sobreviven a una recarga fallida). */
  datos: T | undefined;
  claveDatos: string | null;
}

export interface OpcionesCarga<T> {
  /** Milisegundos de espera antes de pedir los datos (búsquedas mientras se escribe). */
  retraso?: number;
  /** Mientras llega la nueva clave, devuelve los datos de la anterior en vez de `undefined`. */
  conservarAnteriores?: boolean;
  /** Recibe los datos de cada respuesta, p. ej. para iniciar un formulario editable. */
  alCargar?: (datos: T) => void;
  /** Recibe el error de cada petición fallida, p. ej. para mostrar un aviso. */
  alError?: (error: Error) => void;
}

export interface Carga<T> {
  /** Datos de la clave actual; `undefined` mientras no haya respuesta correcta. */
  datos: T | undefined;
  /** Error de la última petición de la clave actual. */
  error: Error | undefined;
  /** `true` mientras la clave o la revisión actual no tenga respuesta. */
  cargando: boolean;
  /** Vuelve a pedir la clave actual, p. ej. tras guardar o borrar. */
  recargar: () => void;
}

function comoError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

/**
 * Carga datos asíncronos asociados a una clave.
 *
 * `clave` identifica la petición y debe incluir todo lo que use `cargar` (ids, filtros, página);
 * al cambiar se vuelve a pedir y `null` desactiva la carga. El estado solo cambia cuando llega
 * la respuesta: `cargando` se deriva en el render comparando la clave y la revisión de la última
 * respuesta con las actuales, y las respuestas de peticiones anteriores se descartan y cancelan.
 *
 * @example
 * const { datos: sedes = [], cargando, recargar } = useCarga('sedes', () => sedesApi.getAll(), {
 *   alError: (error) => toast.error(error.message),
 * });
 */
export function useCarga<T>(
  clave: string | null,
  cargar: (senal: AbortSignal) => Promise<T>,
  { retraso = 0, conservarAnteriores = false, alCargar, alError }: OpcionesCarga<T> = {},
): Carga<T> {
  const [revision, setRevision] = useState(0);
  const [resultado, setResultado] = useState<Resultado<T> | null>(null);
  const pedir = useEffectEvent(cargar);
  const recibir = useEffectEvent((datos: T) => alCargar?.(datos));
  const avisar = useEffectEvent((error: Error) => alError?.(error));

  useEffect(() => {
    if (clave === null) return;
    const control = new AbortController();
    const solicitar = () => {
      pedir(control.signal).then(
        (datos) => {
          if (control.signal.aborted) return;
          setResultado({ clave, revision, error: undefined, datos, claveDatos: clave });
          recibir(datos);
        },
        (motivo: unknown) => {
          if (control.signal.aborted) return;
          const error = comoError(motivo);
          setResultado((previo) => ({
            clave, revision, error, datos: previo?.datos, claveDatos: previo?.claveDatos ?? null,
          }));
          avisar(error);
        },
      );
    };
    if (retraso <= 0) {
      solicitar();
      return () => control.abort();
    }
    const temporizador = setTimeout(solicitar, retraso);
    return () => {
      clearTimeout(temporizador);
      control.abort();
    };
  }, [clave, revision, retraso]);

  const recargar = useCallback(() => setRevision((actual) => actual + 1), []);
  const respondida = resultado !== null && resultado.clave === clave && resultado.revision === revision;
  const datosVigentes = resultado?.claveDatos === clave || conservarAnteriores;

  return {
    datos: clave !== null && datosVigentes ? resultado?.datos : undefined,
    error: clave !== null && resultado?.clave === clave ? resultado.error : undefined,
    cargando: clave !== null && !respondida,
    recargar,
  };
}
