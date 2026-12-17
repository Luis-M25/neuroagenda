'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { useCarga } from '@/hooks/useCarga';
import { actividadUnificadaApi } from '@/lib/api/modulos-funcionales.api';
import { AccionGuardadoHce } from './AccionGuardadoHce';
import { CampoClinico } from './CampoClinico';
import { useGuardadoHce } from './useGuardadoHce';

export function ActividadFuncionalUnificadaForm({ pacienteId, editable = true }: {
  pacienteId: string;
  editable?: boolean;
}) {
  const [registro, setRegistro] = useState<Awaited<ReturnType<typeof actividadUnificadaApi.consultar>> | null>(null);
  const [texto, setTexto] = useState('');
  const { control, ejecutar, registrarGuardado, setGuardadas } = useGuardadoHce();
  const accion = control('actividad', editable);
  const { cargando } = useCarga(`actividad-funcional:${pacienteId}`, () => actividadUnificadaApi.consultar(pacienteId), {
    alCargar: (resultado) => {
      setRegistro(resultado);
      setTexto(resultado.datos.texto ?? '');
      setGuardadas(resultado.version ? ['actividad'] : []);
    },
    alError: () => setRegistro(null),
  });

  const guardar = () => ejecutar('actividad', async () => {
    if (!registro || accion.deshabilitado) return;
    const resultado = await actividadUnificadaApi.guardar(pacienteId, { texto: texto.trim(), version: registro.version });
    setRegistro(resultado);
    setTexto(resultado.datos.texto ?? '');
    registrarGuardado(['actividad']);
    toast.success('Actividad y funcionalidad guardada');
  });

  if (cargando) return <p role="status" className="text-sm">Cargando.</p>;
  if (!registro) return <p role="alert" className="text-sm">No se pudo cargar actividad y funcionalidad.</p>;
  return (
    <div className="space-y-3">
      <CampoClinico
        etiqueta={registro.grupo === 'NINO' ? 'Juego, participación escolar y autonomía' : 'Actividades diarias, autonomía y participación'}
        value={texto}
        onChange={setTexto}
        disabled={accion.deshabilitado}
      />
      <AccionGuardadoHce control={accion} editable={editable} guardar={guardar} etiqueta="actividad y funcionalidad" />
    </div>
  );
}
