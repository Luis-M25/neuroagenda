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

const palabras = (texto?: string | null) => texto?.trim().split(/\s+/).filter(Boolean) ?? [];

/**
 * Separa un nombre en primera parte y resto, ya en formato de nombre propio. Usa las partes guardadas y solo
 * parte el texto completo en los registros antiguos que no las tienen. El formato se aplica al texto unido,
 * para que las partículas queden igual que al mostrarlo («María del Carmen»).
 */
function separar(primeraGuardada?: string | null, segundaGuardada?: string | null, completo?: string | null) {
  const hayGuardada = !!primeraGuardada?.trim();
  const origen = hayGuardada
    ? [...palabras(primeraGuardada), ...palabras(segundaGuardada)]
    : palabras(completo);
  const corte = hayGuardada ? palabras(primeraGuardada).length : 1;
  const unido = formatearNombrePropio(origen.join(' '));
  const partes = palabras(unido);
  return { primera: partes.slice(0, corte).join(' '), segunda: partes.slice(corte).join(' '), unido };
}

/** Nombres para el formulario de edición, sin perder el segundo nombre. */
export function nombresDeRegistro(registro: RegistroConNombres) {
  const { primera, segunda, unido } = separar(registro.primerNombre, registro.segundoNombre, registro.nombres);
  return { primerNombre: primera, segundoNombre: segunda, nombres: unido };
}

/** Apellidos para el formulario de edición; misma regla que {@link nombresDeRegistro}. */
export function apellidosDeRegistro(registro: RegistroConNombres) {
  const { primera, segunda, unido } = separar(registro.primerApellido, registro.segundoApellido, registro.apellidos);
  return { primerApellido: primera, segundoApellido: segunda, apellidos: unido };
}

const PARTICULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'van', 'von']);

function capitalizar(palabra: string) {
  return palabra.charAt(0).toLocaleUpperCase('es') + palabra.slice(1).toLocaleLowerCase('es');
}

const mezclaMayusculas = (texto: string) => texto !== texto.toLocaleLowerCase('es') && texto !== texto.toLocaleUpperCase('es');

/**
 * Pone un nombre o apellido en formato de nombre propio («ORLEY ZAMBRANO» → «Orley Zambrano»,
 * «kiara carolina ZAMBRANO vera» → «Kiara Carolina Zambrano Vera»). Se corrige palabra por palabra lo que está
 * todo en mayúsculas o todo en minúsculas; las que ya mezclan ambas («McDonald», «De») se respetan.
 */
export function formatearNombrePropio(texto?: string | null): string {
  return (texto ?? '').trim().replace(/\s+/g, ' ').split(' ').map((palabra, indice) =>
    // Los guiones y apóstrofos separan partes que se tratan por igual («Ana-María», «O'Neil»).
    palabra.split(/(['’-])/).map((parte) => {
      if (mezclaMayusculas(parte)) return parte;
      return indice > 0 && PARTICULAS.has(parte.toLocaleLowerCase('es')) ? parte.toLocaleLowerCase('es') : capitalizar(parte);
    }).join('')).join(' ');
}

/** Nombre completo para mostrar: ambos nombres y ambos apellidos, en formato de nombre propio. */
export function nombreVisible(registro: RegistroConNombres) {
  return joinFirst(nombresDeRegistro(registro).nombres, apellidosDeRegistro(registro).apellidos);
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
