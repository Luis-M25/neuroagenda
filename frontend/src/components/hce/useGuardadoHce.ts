import { useRef, useState } from 'react';
import { toast } from 'sonner';

export function useGuardadoHce() {
  const [guardadas, setGuardadas] = useState<string[]>([]);
  const [editando, setEditando] = useState<string[]>([]);
  const [pendiente, setPendiente] = useState<string | null>(null);
  const enCurso = useRef(false);

  function registrarGuardado(secciones: string[]) {
    setGuardadas((prev) => Array.from(new Set([...prev, ...secciones])));
    setEditando((prev) => prev.filter((seccion) => !secciones.includes(seccion)));
  }

  async function ejecutar(seccion: string, accion: () => Promise<void>) {
    if (enCurso.current) return;
    enCurso.current = true;
    setPendiente(seccion);
    try {
      await accion();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudieron guardar los datos.');
    } finally {
      enCurso.current = false;
      setPendiente(null);
    }
  }

  function control(seccion: string, editable: boolean) {
    const lectura = guardadas.includes(seccion) && !editando.includes(seccion);
    return {
      lectura,
      deshabilitado: !editable || lectura || pendiente !== null,
      ocupado: pendiente === seccion,
      bloqueado: pendiente !== null,
      editar: () => setEditando((prev) => [...prev, seccion]),
    };
  }

  return { control, ejecutar, registrarGuardado, setGuardadas, pendiente };
}
