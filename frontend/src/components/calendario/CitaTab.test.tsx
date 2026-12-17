import { render, screen, within } from '@testing-library/react';
import { CitaTab } from './CitaTab';
import { elegirEspecialidad, erroresDeCita } from './reglas-cita';

jest.mock('@/lib/api-client', () => ({ consultoriosApi: { getAll: jest.fn(async () => []) } }));

const especialista = (id: string, nombres: string, especialidad: string) => ({
  especialista: { id, nombres, apellidos: 'Prueba', especialidad },
}) as any;
const especialistas = [especialista('e1', 'Ana', 'Psicología'), especialista('e2', 'Luis', 'Neurología')];
const form = {
  especialistaId: 'e1', especialidad: 'Psicología', fecha: '2026-12-17', horaInicio: '09:00', horaFin: '10:00',
  lugar: 'Consultorio 1 (Matriz)', motivo: '', notasModificacion: '',
};
const cita = { fecha: '2026-12-17', paciente: { nombres: 'Paciente' } } as any;

describe('pestaña Cita / Especialista', () => {
  it('solo ofrece especialistas de la especialidad y el lugar es una lista', () => {
    render(<CitaTab cita={cita} form={form} cambioTurno={false} editable saving={false} especialistas={especialistas}
      especialidades={['Psicología', 'Neurología']} onChange={jest.fn()} onSave={jest.fn()} />);

    const selector = screen.getByLabelText('Especialista');
    expect(within(selector).getByRole('option', { name: 'Ana Prueba' })).toBeInTheDocument();
    expect(within(selector).queryByRole('option', { name: 'Luis Prueba' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Lugar').tagName).toBe('SELECT');
  });

  it('descarta el especialista de otra especialidad y exige elegir uno', () => {
    const cambiado = elegirEspecialidad(form, 'Neurología', especialistas);

    expect(cambiado.especialistaId).toBe('');
    expect(erroresDeCita(cambiado, cita, '2026-12-17')).toEqual({ especialistaId: 'Seleccione un especialista.' });
  });

  it('no deja mover la cita al pasado ni dejar el lugar vacío', () => {
    expect(erroresDeCita({ ...form, fecha: '2026-12-01', lugar: '' }, cita, '2026-12-17'))
      .toEqual({ fecha: 'No puede mover la cita a una fecha pasada.', lugar: 'Seleccione el lugar.' });
  });
});
