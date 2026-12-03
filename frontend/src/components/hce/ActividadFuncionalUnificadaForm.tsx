'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { actividadUnificadaApi } from '@/lib/api/modulos-funcionales.api';
import { TextoArea } from '@/components/forms/CampoConContador';
import { AccionGuardadoHce } from './AccionGuardadoHce';
import { useGuardadoHce } from './useGuardadoHce';

export function ActividadFuncionalUnificadaForm({ pacienteId, editable = true }: {
  pacienteId: string;
  editable?: boolean;
}) {
  const [registro, setRegistro] = useState<Awaited<ReturnType<typeof actividadUnificadaApi.consultar>> | null>(null);
  const [texto, setTexto] = useState('');
  const [cargando, setCargando] = useState(true);
  const { control, ejecutar, registrarGuardado, setGuardadas } = useGuardadoHce();
  const accion = control('actividad', editable);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    actividadUnificadaApi.consultar(pacienteId)
      .then((resultado) => {
        if (!activo) return;
        setRegistro(resultado);
        setTexto(resultado.datos.texto ?? '');
        setGuardadas(resultado.version ? ['actividad'] : []);
      })
      .catch(() => { if (activo) setRegistro(null); })
      .finally(() => { if (activo) setCargando(false); });
    return () => { activo = false; };
  }, [pacienteId, setGuardadas]);

  const guardar = () => ejecutar('actividad', async () => {
    if (!registro || accion.deshabilitado) return;
      const resultado = await actividadUnificadaApi.guardar(pacienteId, { texto: texto.trim(), version: registro.version });
      setRegistro(resultado);
      setTexto(resultado.datos.texto ?? '');
      registrarGuardado(['actividad']);
      toast.success('Actividad y funcionalidad guardada');
  });

  if (cargando) return <p role="status" className="text-sm">Cargando actividad y funcionalidad…</p>;
  if (!registro) return <p role="alert" className="text-sm">No se pudo cargar actividad y funcionalidad.</p>;
  const nino = registro.grupo === 'NINO';
  return (
    <div className="hce-textos-compactos space-y-3">
      <span className="inline-block rounded-full bg-primary-50 px-2 py-1 text-xs font-semibold text-primary-800">{nino ? 'Niño' : 'Adulto'}</span>
      <label className="block text-sm">Actividad y funcionalidad
        <TextoArea className="mt-1 w-full rounded-lg border p-2" rows={4} value={texto}
          readOnly={accion.deshabilitado} onChange={(e) => setTexto(e.target.value)}
          placeholder={nino ? 'Describe el juego, la participación escolar y la autonomía.' : 'Describe las actividades diarias, la autonomía y la participación.'} />
      </label>
      <AccionGuardadoHce control={accion} editable={editable} guardar={guardar} etiqueta="actividad y funcionalidad" />
    </div>
  );
}
