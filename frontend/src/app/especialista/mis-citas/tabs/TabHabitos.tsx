'use client';

import { useEffect, useState } from 'react';
import { RegistrosNombreDescripcion, type DatosNombreDescripcion } from '@/components/hce/RegistrosNombreDescripcion';
import { vistaHabito, type HabitoRegistrado } from '@/components/hce/registros-clinicos';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api/client';

export default function TabHabitos({ pacienteId, editable }: { pacienteId: string | null; editable: boolean }) {
  if (!pacienteId) return null;
  return <HabitosPaciente key={pacienteId} pacienteId={pacienteId} editable={editable} />;
}

function HabitosPaciente({ pacienteId, editable }: { pacienteId: string; editable: boolean }) {
  const ruta = `/hce/paciente/${pacienteId}/habitos`;
  const [habitos, setHabitos] = useState<HabitoRegistrado[]>([]);
  const [carga, setCarga] = useState<'cargando' | 'lista' | 'error'>('cargando');
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const controlador = new AbortController();
    apiClient<HabitoRegistrado[]>(ruta, { signal: controlador.signal })
      .then((datos) => {
        if (controlador.signal.aborted) return;
        setHabitos(datos);
        setCarga('lista');
      })
      .catch(() => { if (!controlador.signal.aborted) setCarga('error'); });
    return () => controlador.abort();
  }, [ruta, intento]);

  async function agregar({ nombre, descripcion }: DatosNombreDescripcion) {
    const habito = await apiClient<HabitoRegistrado>(ruta, {
      method: 'POST',
      body: JSON.stringify({ tipo: nombre, observacion: descripcion || undefined }),
    });
    setHabitos((prev) => [habito, ...prev]);
  }

  if (carga === 'cargando') return <p role="status" className="text-sm text-neutral-600">Cargando hábitos…</p>;
  if (carga === 'error') {
    return (
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <p role="alert">No se pudieron cargar los hábitos.</p>
        <Button type="button" size="sm" variant="outline" onClick={() => { setCarga('cargando'); setIntento((prev) => prev + 1); }}>Reintentar</Button>
      </div>
    );
  }
  return (
    <RegistrosNombreDescripcion singular="hábito" etiquetaNombre="Nombre del hábito" entidad="Habito"
      filas={habitos.map((habito) => ({ id: habito.id, ...vistaHabito(habito), datos: habito }))}
      vacio="Sin hábitos registrados." editable={editable} onAgregar={agregar} />
  );
}
