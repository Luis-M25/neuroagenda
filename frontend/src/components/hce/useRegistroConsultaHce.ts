import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { apiClient } from '@/lib/api/client';
import { useGuardadoHce } from './useGuardadoHce';

export function useRegistroConsultaHce<T extends Record<string, string>>(
  consultaId: string | null, editable: boolean, modulo: string, inicial: T, mensaje: string,
  onSaved?: (datos: T) => void,
) {
  const [form, setForm] = useState(inicial);
  const [cargada, setCargada] = useState<string | null>(null);
  const { control, ejecutar, registrarGuardado, setGuardadas } = useGuardadoHce();
  const ruta = consultaId ? `/hce/consulta/${consultaId}/${modulo}` : null;
  const puedeEditar = editable && ruta !== null && cargada === ruta;
  const accion = control(modulo, puedeEditar);

  useEffect(() => {
    if (!ruta) return;
    let vigente = true;
    apiClient<Partial<T> | null>(ruta, { cache: 'no-store' }).then((respuesta) => {
      if (!vigente) return;
      const valores = { ...inicial };
      for (const campo of Object.keys(inicial) as Array<keyof T>) valores[campo] = respuesta?.[campo] ?? inicial[campo];
      setForm(valores);
      setGuardadas(respuesta ? [modulo] : []);
      setCargada(ruta);
    }).catch((error: unknown) => {
      if (vigente) toast.error(error instanceof Error ? error.message : 'No se pudo cargar el registro clínico.');
    });
    return () => { vigente = false; };
  }, [ruta, inicial, modulo, setGuardadas]);

  const guardar = () => ejecutar(modulo, async () => {
    if (!ruta || accion.deshabilitado) return;
    const respuesta = await apiClient<T>(ruta, { method: 'POST', body: JSON.stringify(form) });
    if (respuesta) setForm((prev) => Object.fromEntries(
      Object.keys(inicial).map((campo) => [campo, respuesta[campo] ?? prev[campo]])) as T);
    registrarGuardado([modulo]);
    onSaved?.(respuesta ?? form);
    toast.success(mensaje);
  });
  return { form, setForm, accion, puedeEditar, guardar };
}
