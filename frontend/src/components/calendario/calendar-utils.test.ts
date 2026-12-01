import type { EditFormCita } from '@/types/api';
import { prepararCambiosCita } from './calendar-utils';

const original = {
  fecha: new Date(2030, 4, 3, 12).toISOString(),
  especialistaId: 'esp-1',
  especialidad: 'Neurología',
  horaInicio: '09:30',
  horaFin: '10:00',
  lugar: 'Consultorio',
  motivo: 'Control',
};

const form: EditFormCita = { ...original, fecha: '2030-05-03', notasModificacion: '' };

it('conserva el turno de 30 minutos al editar solo el motivo', () => {
  expect(prepararCambiosCita(original, { ...form, motivo: 'Seguimiento' })).toEqual({ motivo: 'Seguimiento' });
});

it('calcula un turno de una hora al cambiar la fecha de una cita existente', () => {
  expect(prepararCambiosCita(original, { ...form, fecha: '2030-05-06' })).toEqual({
    fecha: '2030-05-06', horaFin: '10:30',
  });
});

it('rechaza un turno que no se puede completar el mismo día', () => {
  expect(() => prepararCambiosCita(original, { ...form, horaInicio: '23:30' }))
    .toThrow('Selecciona una hora que permita completar la cita el mismo día');
});
