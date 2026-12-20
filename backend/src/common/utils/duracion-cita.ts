import { BadRequestException } from '@nestjs/common';
import { timeToMinutes } from './time.utils';

export const DURACION_CITA_MINUTOS = 60;

export function exigirDuracionCita(duracion: number) {
  if (duracion !== DURACION_CITA_MINUTOS) {
    throw new BadRequestException('La cita debe durar 60 minutos');
  }
}

export function validarIntervaloCita(horaInicio: string, horaFin: string) {
  const horaValida = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  if (!horaValida.test(horaInicio) || !horaValida.test(horaFin)) {
    throw new BadRequestException('El horario de la cita no es válido');
  }
  const duracion = timeToMinutes(horaFin) - timeToMinutes(horaInicio);
  exigirDuracionCita(duracion);
  return duracion;
}
