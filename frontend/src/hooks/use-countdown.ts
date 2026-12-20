import { useCallback, useSyncExternalStore } from 'react';

function segundosRestantes(fin: number | null): number {
  if (fin === null) return 0;
  return Math.max(0, Math.ceil((fin - Date.now()) / 1000));
}

/**
 * Cuenta atrás recalculada contra la hora final, no restando un segundo por
 * tick. Así no acumula deriva si el navegador se retrasa.
 */
export function useCountdown(fin: number | null): number {
  const suscribir = useCallback((actualizar: () => void) => {
    if (segundosRestantes(fin) === 0) return () => {};
    const id = setInterval(() => {
      actualizar();
      if (segundosRestantes(fin) === 0) clearInterval(id);
    }, 250);
    return () => clearInterval(id);
  }, [fin]);

  return useSyncExternalStore(suscribir, () => segundosRestantes(fin), () => 0);
}
