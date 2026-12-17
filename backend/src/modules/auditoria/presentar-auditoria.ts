/** Da a cada registro la forma que ve la pantalla y oculta el contenido clínico a quien no puede verlo. */
import type { Auditoria } from '../../generated/prisma/client';
import { leerJson, type Sujeto } from './sujetos-auditoria';

export type Actor = { rol?: string; roles?: string[] };

export type FilaConAutor = Auditoria & {
  usuario: {
    email: string; rol: string; nombres: string | null; apellidos: string | null;
    especialista: { nombres: string; apellidos: string } | null;
    administracion: { nombres: string; apellidos: string } | null;
  } | null;
};

export const veContenidoClinico = ({ rol, roles = [] }: Actor) =>
  [rol, ...roles].some((propio) => propio === 'ADMIN' || propio === 'ADMISION_PRINCIPAL');

/** Lo que no está aquí se trata como clínico (falla cerrado). */
const ADMINISTRATIVAS = new Set([
  'Cita', 'Paciente', 'Especialista', 'Usuario', 'Administracion', 'Rol', 'HorarioEspecialista', 'BloqueoGrupal',
  'DiaBloqueado', 'Feriado', 'Consultorio', 'Sede', 'Especialidad', 'Seguro', 'Pasante', 'MedicamentoCatalogo',
  'Reporte', 'RefreshToken', 'Notificacion', 'PlantillaModulosHCE', 'EspecialidadModuloHCE', 'HceFormConfig',
  'HcePrivacidadConfig', 'TemplateHCE',
]);
const CAMPOS_CLINICOS = ['alergias', 'enfermedadesPreexistentes', 'notaEspecialista'];
const OCULTOS_EN_DETALLE = ['actor', 'clinico'];

function sin(datos: Record<string, unknown> | null, campos: string[]) {
  if (!datos) return null;
  const resto = Object.entries(datos).filter(([campo]) => !campos.includes(campo));
  return resto.length ? Object.fromEntries(resto) : null;
}

const esClinica = (entidad: string) => !ADMINISTRATIVAS.has(entidad);

/** Los datos actuales de un registro, sin lo que el lector no puede ver. */
export function datosVisibles(entidad: string, datos: Record<string, unknown> | null, lector: Actor) {
  if (veContenidoClinico(lector)) return datos;
  return esClinica(entidad) ? null : sin(datos, CAMPOS_CLINICOS);
}

export function presentar(fila: FilaConAutor, sobre: Sujeto[], lector: Actor) {
  const detalle = leerJson(fila.detalle);
  const actor = detalle?.actor as { correo?: string; rol?: string } | undefined;
  const ficha = fila.usuario?.especialista ?? fila.usuario?.administracion ?? fila.usuario;
  const nombre = [ficha?.nombres, ficha?.apellidos].filter(Boolean).join(' ');
  const correo = actor?.correo ?? fila.usuario?.email ?? (fila.accion === 'INICIO_SESION' ? String(detalle?.email ?? '') : '');
  const quien = fila.usuario || correo
    ? { nombre: nombre || null, correo: correo || null, rol: actor?.rol ?? fila.usuario?.rol ?? null }
    : null;

  let antes = leerJson(fila.antes);
  let despues = leerJson(fila.despues);
  let visible = sin(detalle, OCULTOS_EN_DETALLE);
  let motivo = fila.motivo;
  let restringido = false;
  if (!veContenidoClinico(lector)) {
    const clinico = esClinica(fila.entidad) || fila.accion.includes('MODULO_HCE') || detalle?.clinico === true;
    if (clinico) {
      antes = despues = visible = motivo = null;
      restringido = true;
    } else if (CAMPOS_CLINICOS.some((campo) => campo in (antes ?? {}) || campo in (despues ?? {}))) {
      antes = sin(antes, CAMPOS_CLINICOS);
      despues = sin(despues, CAMPOS_CLINICOS);
      restringido = true;
    }
  }

  return {
    id: fila.id, fecha: fila.createdAt, accion: fila.accion, entidad: fila.entidad, entidadId: fila.entidadId,
    quien, sobre, motivo, detalle: visible, antes, despues, restringido,
  };
}
