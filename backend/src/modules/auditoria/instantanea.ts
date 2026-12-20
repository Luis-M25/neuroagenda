/** Lectura de un registro para anotar su antes y después, sin secretos ni datos internos. */
import { sinElegir } from '../../common/valores-sin-elegir';

const SECRETO = /pass|contrase|hash|token|secret|cookie|authorization|credential|checksum|storagekey/i;
// Identificadores internos, marcas de tiempo y rutas de archivos: ruido en «antes/después».
const INTERNO = /^(id|createdAt|updatedAt|versionSesion|ultimoAcceso)$|PorId$|Url$/;

export const esCampoSecreto = (campo: string) => SECRETO.test(campo);

export type Instantanea = Record<string, unknown>;

type Lector = { findFirst(args: { where: Record<string, string> }): Promise<Record<string, unknown> | null> };

const vacio = (valor: unknown) => valor === null || valor === undefined || valor === '' || (Array.isArray(valor) && !valor.length);

/** Une las fuentes de un registro (p. ej. especialista y su cuenta); `null` si no existe ninguna. */
export async function leerInstantanea(
  prisma: object,
  fuentes: Array<[string, string]>,
  id: string,
): Promise<Instantanea | null> {
  const filas = await Promise.all(fuentes.map(([modelo, campo]) =>
    (prisma as Record<string, Lector>)[modelo].findFirst({ where: { [campo]: id } })));
  if (filas.every((fila) => !fila)) return null;
  const union: Instantanea = {};
  for (const [indice, fila] of filas.entries()) {
    for (const [campo, valor] of Object.entries(fila ?? {})) {
      if (campo in union || SECRETO.test(campo) || INTERNO.test(campo) || sinElegir(fuentes[indice][0], campo, valor)) continue;
      union[campo] = valor instanceof Date ? valor.toISOString() : valor;
    }
  }
  return union;
}

function conDatos(registro: Instantanea) {
  return Object.fromEntries(Object.entries(registro).filter(([campo, valor]) => !vacio(valor) && !/Ids?$/.test(campo)));
}

/** Alta: solo «después». Baja: solo «antes». Edición: únicamente los campos que cambiaron. */
export function diferencia(antes: Instantanea | null, despues: Instantanea | null, contexto: string[] = []) {
  if (!antes) return despues ? { despues: conDatos(despues) } : {};
  if (!despues) return { antes: conDatos(antes) };
  const cambiados = Object.keys({ ...antes, ...despues })
    .filter((campo) => JSON.stringify(antes[campo] ?? null) !== JSON.stringify(despues[campo] ?? null));
  if (!cambiados.length) return {};
  return {
    antes: Object.fromEntries([...new Set([...contexto, ...cambiados])].map((campo) => [campo, antes[campo] ?? null])),
    despues: Object.fromEntries(cambiados.map((campo) => [campo, despues[campo] ?? null])),
  };
}
