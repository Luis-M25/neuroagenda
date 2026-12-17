'use client';

import { RegistrosNombreDescripcion, type DatosNombreDescripcion } from './RegistrosNombreDescripcion';
import { soloElegidos, vistaAlergia, type AlergiaRegistrada } from './registros-clinicos';

/** Mismo formulario de alergias para la atención del especialista y el triaje. */
export function AlergiasPanel({ alergias, editable, onAgregar, onEliminar }: {
  alergias: AlergiaRegistrada[];
  editable: boolean;
  onAgregar: (datos: DatosNombreDescripcion) => Promise<void>;
  onEliminar?: (id: string) => Promise<void>;
}) {
  const filas = alergias.filter((alergia) => alergia.activa !== false)
    .map((alergia) => ({ id: alergia.id, ...vistaAlergia(alergia), datos: soloElegidos('alergia', alergia) }));
  return (
    <RegistrosNombreDescripcion singular="alergia" etiquetaNombre="Nombre de la alergia" entidad="Alergia"
      filas={filas} vacio="Sin alergias registradas." editable={editable} onAgregar={onAgregar} onEliminar={onEliminar} />
  );
}
