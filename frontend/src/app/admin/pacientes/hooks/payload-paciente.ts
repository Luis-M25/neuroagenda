import { conNombresNormalizados } from '@/lib/nombres-persona';
import type { PacienteForm } from './usePacienteForm';

export function csvToArray(value: string): string[] {
  return value.split(/,|;/).map((s) => s.trim()).filter(Boolean);
}

export function arrayToCsv(arr: string[]): string {
  return arr.join(', ');
}

/**
 * Datos del formulario de paciente tal como se envían al servidor. Los nombres y apellidos se normalizan
 * («ORLEY» → «Orley») y los opcionales vacíos se omiten.
 */
export function construirPayloadPaciente(current: PacienteForm, editando = false) {
  const omitIfEmpty = <T extends string | undefined>(v: T): T | undefined => (v && v.trim().length > 0 ? v : undefined);
  const normalizePhone = (v: string) => v.replace(/[\s-]/g, '');
  return conNombresNormalizados({
    primerNombre: current.primerNombre,
    segundoNombre: omitIfEmpty(current.segundoNombre),
    primerApellido: current.primerApellido,
    segundoApellido: omitIfEmpty(current.segundoApellido),
    nombres: current.nombres,
    apellidos: current.apellidos,
    tipoIdentificacion: current.tipoIdentificacion,
    numeroIdentificacion: current.numeroIdentificacion,
    genero: current.genero,
    fechaNacimiento: current.fechaNacimiento,
    estadoCivil: current.estadoCivil,
    telefono: normalizePhone(current.telefono),
    telefonoSecundario: omitIfEmpty(normalizePhone(current.telefonoSecundario)),
    // Al editar, una cadena vacía borra el correo guardado.
    email: editando ? current.email.trim() : omitIfEmpty(current.email.trim()),
    direccion: current.direccion,
    provincia: current.provincia,
    canton: current.canton,
    parroquia: omitIfEmpty(current.parroquia),
    zona: current.zona,
    grupoSanguineo: current.grupoSanguineo,
    tipoSeguro: current.tipoSeguro,
    nombreConvenio: omitIfEmpty(current.nombreConvenio),
    alergias: current.alergias ? csvToArray(current.alergias) : [],
    ...(current.alergiasNuevas?.length ? { alergiasNuevas: current.alergiasNuevas } : {}),
    enfermedadesPreexistentes: current.enfermedadesPreexistentes ? csvToArray(current.enfermedadesPreexistentes) : [],
    emergenciaNombre: current.emergenciaNombre,
    emergenciaTelefono: normalizePhone(current.emergenciaTelefono),
    emergenciaParentesco: current.emergenciaParentesco,
    laboralEmpresa: omitIfEmpty(current.laboralEmpresa),
    laboralCargo: omitIfEmpty(current.laboralCargo),
    laboralDireccion: omitIfEmpty(current.laboralDireccion),
    laboralTelefono: omitIfEmpty(normalizePhone(current.laboralTelefono)),
  });
}
