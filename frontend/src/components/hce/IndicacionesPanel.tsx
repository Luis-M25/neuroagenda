'use client';

import { apiClient } from '@/lib/api/client';
import { RegistrosNombreDescripcion, type DatosNombreDescripcion } from './RegistrosNombreDescripcion';
import { soloElegidos, vistaIndicacion, type IndicacionRegistrada } from './registros-clinicos';

export function IndicacionesPanel({ consultaId, indicaciones, editable, onChange }: {
  consultaId: string | null;
  indicaciones: IndicacionRegistrada[];
  editable: boolean;
  onChange: (actualizar: (previas: IndicacionRegistrada[]) => IndicacionRegistrada[]) => void;
}) {
  async function agregar(datos: DatosNombreDescripcion) {
    const creada = await apiClient<IndicacionRegistrada>(`/hce/consulta/${consultaId}/indicacion`, { method: 'POST', body: JSON.stringify(datos) });
    onChange((previas) => [...previas, creada]);
  }

  async function eliminar(id: string) {
    await apiClient(`/hce/indicacion/${id}`, { method: 'DELETE' });
    onChange((previas) => previas.filter((indicacion) => indicacion.id !== id));
  }

  return (
    <RegistrosNombreDescripcion singular="indicación" etiquetaNombre="Nombre de la indicación" entidad="Indicacion"
      filas={indicaciones.map((indicacion) => ({
        id: indicacion.id, ...vistaIndicacion(indicacion), datos: soloElegidos('indicacion', indicacion),
      }))}
      vacio="Sin indicaciones registradas." editable={editable && !!consultaId} onAgregar={agregar} onEliminar={eliminar} />
  );
}
