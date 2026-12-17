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

const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'van', 'von']);

function capitalizar(palabra: string) {
  return palabra.charAt(0).toLocaleUpperCase('es') + palabra.slice(1).toLocaleLowerCase('es');
}

/**
 * Pone un nombre o apellido en formato de nombre propio («ORLEY ZAMBRANO» → «Orley Zambrano»).
 * Solo corrige lo escrito todo en mayúsculas o todo en minúsculas; si ya mezcla ambas, respeta lo escrito
 * (p. ej. «De la Torre», «McDonald»).
 */
export function formatearNombrePropio(texto?: string | null): string {
  const limpio = (texto ?? '').trim().replace(/\s+/g, ' ');
  const mezcla = limpio !== limpio.toLocaleLowerCase('es') && limpio !== limpio.toLocaleUpperCase('es');
  if (!limpio || mezcla) return limpio;
  return limpio.split(' ').map((palabra, indice) => indice > 0 && PARTICULAS.has(palabra.toLocaleLowerCase('es'))
    ? palabra.toLocaleLowerCase('es')
    : palabra.split('-').map(capitalizar).join('-')).join(' ');
}

/** Nombre completo para mostrar: ambos nombres y ambos apellidos, en formato de nombre propio. */
export function nombreVisible(registro: RegistroConNombres) {
  return joinFirst(formatearNombrePropio(nombresDeRegistro(registro).nombres), formatearNombrePropio(apellidosDeRegistro(registro).apellidos));
}

const CAMPOS_NOMBRE = ['primerNombre', 'segundoNombre', 'primerApellido', 'segundoApellido', 'nombres', 'apellidos'];

/** Copia de los datos de una persona con sus nombres y apellidos en formato de nombre propio, para guardarlos. */
export function conNombresNormalizados<T extends object>(datos: T): T {
  const copia = { ...datos } as Record<string, unknown>;
  for (const campo of CAMPOS_NOMBRE) {
    if (typeof copia[campo] === 'string') copia[campo] = formatearNombrePropio(copia[campo]);
  }
  return copia as T;
}
