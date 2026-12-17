// Un especialista deshabilitado o suspendido sigue apareciendo en las pantallas de gestión, marcado,
// para que el filtro «Estado» tenga sentido y se pueda dejar su horario listo.
const ETIQUETA_ESTADO: Record<string, string> = { DESHABILITADO: 'Deshabilitado', SUSPENDIDO_TEMPORAL: 'Suspendido' };

/** Texto que se añade a la etiqueta de un especialista que no está habilitado (vacío si lo está). */
export function sufijoEstado(estado?: string | null) {
  const etiqueta = estado ? ETIQUETA_ESTADO[estado] : undefined;
  return etiqueta ? ` · ${etiqueta}` : '';
}

/** Aviso sobre el especialista elegido cuando no está habilitado. */
export function AvisoEstadoEspecialista({ especialistas, especialistaId }: { especialistas: any[]; especialistaId: string }) {
  const elegido = especialistas.find((e) => (e.especialista || e).id === especialistaId);
  const estado: string | undefined = (elegido?.especialista || elegido)?.estado;
  const etiqueta = estado ? ETIQUETA_ESTADO[estado] : undefined;
  if (!etiqueta) return null;
  return (
    <p role="status" className="aviso aviso-advertencia px-4 py-2 text-sm">
      Este especialista está {etiqueta.toLowerCase()}: no recibe citas nuevas. Puede dejar su horario listo para cuando se habilite de nuevo.
    </p>
  );
}
