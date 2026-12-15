import { useEffect, useState } from 'react';

function segundosRestantes(fin: number | null): number {
  if (fin === null) return 0;
  return Math.max(0, Math.ceil((fin - Date.now()) / 1000));
}

/**
 * Cuenta atrás recalculada contra la hora final, no restando un segundo por
 * tick. Así no acumula deriva si el navegador se retrasa.
 */
export function useCountdown(fin: number | null): number {
  const [segundos, setSegundos] = useState(() => segundosRestantes(fin));

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- resincroniza al cambiar la hora final
    setSegundos(segundosRestantes(fin));
    if (fin === null) return;

    const id = setInterval(() => {
      const restantes = segundosRestantes(fin);
      setSegundos(restantes);
      if (restantes === 0) clearInterval(id);
    }, 250);
    return () => clearInterval(id);
  }, [fin]);

  return segundos;
}
