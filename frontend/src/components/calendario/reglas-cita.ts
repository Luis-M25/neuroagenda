import type { Cita, EditFormCita, UsuarioConEspecialista } from '@/types/api';
import { horaFinCita } from '@/lib/duracion-cita';
import { hoyEcuador } from '@/lib/utils';
import { inputDateStr } from './calendar-utils';

/** Especialistas de la especialidad elegida. El ya asignado se conserva para no vaciar el selector. */
export function especialistasDeEspecialidad(especialistas: UsuarioConEspecialista[], especialidad: string, actualId: string) {
  return especialistas.filter(({ especialista }) => (
    !especialidad || especialista.especialidad === especialidad || especialista.id === actualId
  ));
}

/** Al cambiar de especialidad se descarta el especialista que no pertenece a ella. */
export function elegirEspecialidad(form: EditFormCita, especialidad: string, especialistas: UsuarioConEspecialista[]): EditFormCita {
  const actual = especialistas.find(({ especialista }) => especialista.id === form.especialistaId)?.especialista;
  const sirve = !especialidad || actual?.especialidad === especialidad;
  return { ...form, especialidad, especialistaId: sirve ? form.especialistaId : '' };
}

/** Elegir un especialista fija también su especialidad. */
export function elegirEspecialista(form: EditFormCita, especialistaId: string, especialistas: UsuarioConEspecialista[]): EditFormCita {
  const elegido = especialistas.find(({ especialista }) => especialista.id === especialistaId)?.especialista;
  return { ...form, especialistaId, especialidad: elegido?.especialidad || form.especialidad };
}

type ErroresCita = Partial<Record<'especialidad' | 'especialistaId' | 'fecha' | 'horaInicio' | 'lugar', string>>;

export function erroresDeCita(form: EditFormCita, cita: Pick<Cita, 'fecha'>, hoy = hoyEcuador()): ErroresCita {
  const errores: ErroresCita = {};
  if (!form.especialidad) errores.especialidad = 'Seleccione una especialidad.';
  if (!form.especialistaId) errores.especialistaId = 'Seleccione un especialista.';
  if (!form.fecha) errores.fecha = 'La fecha es obligatoria.';
  else if (form.fecha !== inputDateStr(cita.fecha) && form.fecha < hoy) errores.fecha = 'No puede mover la cita a una fecha pasada.';
  if (!form.horaInicio) errores.horaInicio = 'La hora de inicio es obligatoria.';
  else if (!horaFinCita(form.horaInicio)) errores.horaInicio = 'La cita debe terminar el mismo día.';
  if (!form.lugar) errores.lugar = 'Seleccione el lugar.';
  return errores;
}
