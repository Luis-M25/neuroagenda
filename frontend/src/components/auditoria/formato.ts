import { etiquetaCodigo } from '@/lib/etiquetas-auditoria';
import { formatearNombrePropio } from '@/lib/nombres-persona';
import { etiquetaDatoPaciente } from '@/lib/utils';

const ZONA = 'America/Guayaquil';
const conHora = new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'medium', timeZone: ZONA });

/** Fecha y hora de Ecuador. */
export const fechaHora = (fecha: string) => conHora.format(new Date(fecha));

const ACCIONES: Record<string, string> = {
  RESTABLECER_PASSWORD: 'Restableció la contraseña',
  CAMBIAR_CONTRASENA: 'Cambió su contraseña',
  INICIO_SESION: 'Inició sesión',
  CERRAR_SESION: 'Cerró sesión',
  TOKEN_REUSE_DETECTED: 'Se detectó la reutilización de una sesión',
};
export const etiquetaAccion = (accion: string) => ACCIONES[accion] ?? etiquetaCodigo(accion);

const CAMPOS: Record<string, string> = {
  motivoConsulta: 'Motivo de consulta', enfermedadActual: 'Enfermedad actual', motivoCancelacion: 'Motivo de cancelación',
  fechaCancelacion: 'Fecha de cancelación', horaInicio: 'Hora de inicio', horaFin: 'Hora de fin', createdAt: 'Creado',
  updatedAt: 'Última modificación', fechaNacimiento: 'Fecha de nacimiento', numeroIdentificacion: 'Identificación',
  tipoIdentificacion: 'Tipo de identificación', codigoCIE10: 'Código CIE-10', enfermedadesPreexistentes: 'Enfermedades preexistentes',
  notaAdmin: 'Nota de administración', notaEspecialista: 'Nota del especialista', notasModificacion: 'Motivo de la modificación',
  descripcion: 'Descripción', telefono: 'Teléfono', direccion: 'Dirección', genero: 'Género', categoria: 'Categoría',
  ambito: 'Ámbito', resultado: 'Resultado', citasCanceladas: 'Citas canceladas', duracionMinutos: 'Duración (minutos)',
  canton: 'Cantón', grupoSanguineo: 'Grupo sanguíneo', tipoSeguro: 'Tipo de seguro', fechaModificacion: 'Fecha de modificación',
  emergenciaNombre: 'Contacto de emergencia', emergenciaTelefono: 'Teléfono de emergencia',
  emergenciaParentesco: 'Parentesco del contacto', ultimoAcceso: 'Último acceso',
  dia: 'Día', diaSemana: 'Día de la semana', profesional: 'Profesional', versiones: 'Versiones anteriores',
  reemplazadaEn: 'Reemplazada el', autor: 'Quién', texto: 'Texto', campos: 'Campos enviados',
  quien: 'Quién', queHizo: 'Qué hizo', sobreQuien: 'Sobre quién', antesDelCambio: 'Antes', despuesDelCambio: 'Después',
  detalleDelCambio: 'Detalle', fechaDelCambio: 'Fecha y hora', motivoDelCambio: 'Motivo del cambio',
};
export function etiquetaCampo(campo: string) {
  return CAMPOS[campo] ?? etiquetaCodigo(campo);
}

/** Identificadores internos, secretos y rutas de archivos: no se muestran. */
const OCULTOS = /^id$|Ids?$|PorId$|password|passwordHash|token|hash|checksum|storageKey|Url$|^actor$|^clinico$|^whatsapp|^notificacionEnviada|^slotLiberado$|^esRecurrente$|^versionSesion$/i;
/** Quién hizo cada cosa: solo para cuentas administrativas. */
const AUTORIA = /^(canceladaPor|modificadaPor|registradoPor|confirmadoPor|creadoPor|bloqueadoPor|autor|registro|actualizacion)$/;

export const esVacio = (valor: unknown): boolean => valor === null || valor === undefined || valor === ''
  || (Array.isArray(valor) && !valor.length)
  || (typeof valor === 'object' && valor !== null && !Array.isArray(valor) && !Object.keys(valor).length);

export function camposVisibles(datos: Record<string, unknown>, conAutoria: boolean) {
  return Object.entries(datos).filter(([campo, valor]) =>
    !OCULTOS.test(campo) && (conAutoria || !AUTORIA.test(campo)) && !esVacio(valor));
}

const CAMPOS_DE_NOMBRE = /^(nombres|apellidos|primerNombre|segundoNombre|primerApellido|segundoApellido|emergenciaNombre)$/;

/** Nombre en formato propio; deja intactos los correos y la identificación entre paréntesis. */
export function nombreDeSujeto(texto: string) {
  if (texto.includes('@')) return texto;
  const [nombre, ...resto] = texto.split(' (');
  return [formatearNombrePropio(nombre), ...resto].join(' (');
}

export function textoValor(valor: string | number | boolean, campo = ''): string {
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No';
  if (typeof valor === 'number') return String(valor);
  if (CAMPOS_DE_NOMBRE.test(campo)) return formatearNombrePropio(valor);
  const conocida = etiquetaDatoPaciente(valor);
  if (valor && conocida !== valor) return conocida;
  // Las fechas sin hora se guardan a medianoche (UTC o de Ecuador): se muestran sin hora y sin cambiar el día.
  const dia = /^(\d{4})-(\d{2})-(\d{2})(T0[05]:00:00(\.000)?Z)?$/.exec(valor);
  if (dia) return `${dia[3]}/${dia[2]}/${dia[1]}`;
  if (/^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:\d{2})$/.test(valor)) return fechaHora(valor);
  return /^[A-Z]{3,}(_[A-Z]+)*$/.test(valor) ? etiquetaCodigo(valor) : valor;
}
