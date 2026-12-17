/** Une las partes no vacías de un nombre separadas por un espacio. */
export function joinFirst(...partes: Array<string | undefined | null>): string {
  return partes.filter((parte) => !!parte && String(parte).trim().length > 0).map((parte) => String(parte).trim()).join(' ');
}

interface RegistroConNombres {
  primerNombre?: string | null;
  segundoNombre?: string | null;
  nombres?: string | null;
  primerApellido?: string | null;
  segundoApellido?: string | null;
  apellidos?: string | null;
}

function partir(texto?: string | null) {
  const partes = texto?.trim().split(/\s+/).filter(Boolean) ?? [];
  return { primero: partes[0] ?? '', resto: partes.slice(1).join(' ') };
}

/**
 * Nombres para el formulario de edición. Usa las partes guardadas (primer y segundo nombre) y solo parte el
 * texto completo en los registros antiguos que no las tienen, para no perder el segundo nombre al editar.
 */
export function nombresDeRegistro(registro: RegistroConNombres) {
  const guardado = registro.primerNombre?.trim();
  const { primero, resto } = partir(guardado ? undefined : registro.nombres);
  const primerNombre = guardado || primero;
  const segundoNombre = guardado ? (registro.segundoNombre?.trim() ?? '') : resto;
  return { primerNombre, segundoNombre, nombres: joinFirst(primerNombre, segundoNombre) };
}

/** Apellidos para el formulario de edición; misma regla que {@link nombresDeRegistro}. */
export function apellidosDeRegistro(registro: RegistroConNombres) {
  const guardado = registro.primerApellido?.trim();
  const { primero, resto } = partir(guardado ? undefined : registro.apellidos);
  const primerApellido = guardado || primero;
  const segundoApellido = guardado ? (registro.segundoApellido?.trim() ?? '') : resto;
  return { primerApellido, segundoApellido, apellidos: joinFirst(primerApellido, segundoApellido) };
}
