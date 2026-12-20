type Persona = {
  nombres?: string | null;
  apellidos?: string | null;
  primerNombre?: string | null;
  segundoNombre?: string | null;
  primerApellido?: string | null;
  segundoApellido?: string | null;
  numeroIdentificacion?: string | null;
};

/** Texto comparable: sin mayúsculas, sin tildes y con los espacios normalizados. */
export function normalizarBusqueda(texto?: string | null): string {
  return (texto ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

/** `true` si el texto contiene la búsqueda sin distinguir mayúsculas ni tildes («maria» encuentra «María»). */
export function contieneBusqueda(texto: string | null | undefined, busqueda: string): boolean {
  return normalizarBusqueda(texto).includes(normalizarBusqueda(busqueda));
}

export function coincidePersona(persona: Persona | null | undefined, busqueda: string): boolean {
  const campos = [
    persona?.nombres, persona?.apellidos, persona?.primerNombre, persona?.segundoNombre,
    persona?.primerApellido, persona?.segundoApellido, persona?.numeroIdentificacion,
  ].map(normalizarBusqueda);
  return normalizarBusqueda(busqueda).split(' ').filter(Boolean)
    .every((termino) => campos.some((campo) => campo.includes(termino)));
}
