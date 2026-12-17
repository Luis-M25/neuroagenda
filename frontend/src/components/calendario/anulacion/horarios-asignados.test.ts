import { citaAsignadaEn, horariosDelEspecialista } from './horarios-asignados';
import type { CitaConReagendamiento } from './ListaCitasReagendar';

const cita = (id: string, especialistaId: string): CitaConReagendamiento => ({
  estadoReagendamiento: 'reagendada',
  cita: { id, fecha: '2099-01-12', paciente: 'Ficticio', horaInicio: '08:00', horaFin: '09:00', especialista: especialistaId, especialistaId, especialidad: 'Optometría', estado: 'PENDIENTE' },
});
const citas = [cita('cita-1', 'esp-1'), cita('cita-2', 'esp-2')];
const diez = { fecha: '2099-01-15', horaInicio: '10:00', horaFin: '11:00', duracionMinutos: 60 };
const asignaciones = { 'cita-1': diez };

describe('horarios asignados al reagendar', () => {
  it('el horario del especialista 1 no aparece como elegido en el calendario del especialista 2', () => {
    expect(horariosDelEspecialista(asignaciones, citas, 'esp-1')).toEqual([diez]);
    expect(horariosDelEspecialista(asignaciones, citas, 'esp-2')).toEqual([]);
  });

  it('solo reconoce como ocupado el horario de las citas del mismo especialista', () => {
    expect(citaAsignadaEn(asignaciones, citas, 'esp-1', diez)).toBe('cita-1');
    expect(citaAsignadaEn(asignaciones, citas, 'esp-2', diez)).toBeUndefined();
  });

  it('no confunde otro día u otra hora del mismo especialista', () => {
    expect(citaAsignadaEn(asignaciones, citas, 'esp-1', { ...diez, horaInicio: '11:00' })).toBeUndefined();
    expect(citaAsignadaEn(asignaciones, citas, 'esp-1', { ...diez, fecha: '2099-01-16' })).toBeUndefined();
  });
});
