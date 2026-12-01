type Persona = {
  nombres?: string | null;
  apellidos?: string | null;
  numeroIdentificacion?: string | null;
};

export function coincidePersona(persona: Persona | null | undefined, busqueda: string): boolean {
  const campos = [persona?.nombres, persona?.apellidos, persona?.numeroIdentificacion]
    .map((campo) => campo?.toLowerCase() ?? '');
  return busqueda.toLowerCase().trim().split(/\s+/)
    .every((termino) => campos.some((campo) => campo.includes(termino)));
}
