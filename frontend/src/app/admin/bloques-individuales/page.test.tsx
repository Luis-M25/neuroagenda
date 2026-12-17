import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { toast } from 'sonner';
import { especialistasApi } from '@/lib/api/especialistas.api';
import { ApiError } from '@/lib/api/client';
import BloquesIndividualesPage from './page';

jest.mock('@/lib/api/especialistas.api', () => ({
  especialistasApi: { getAll: jest.fn(), updateEstado: jest.fn(), cambiarEstadoGrupal: jest.fn() },
}));
jest.mock('@/lib/api-client', () => jest.requireMock('@/lib/api/especialistas.api'));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const persona = (id: string, nombre: string, extra: object = {}) => ({
  id: `usuario-${id}`,
  especialista: { id, nombres: nombre, apellidos: 'Ficticio', estado: 'HABILITADO', ...extra },
});

const cita = {
  id: 'cita-1', fecha: '2099-01-12T05:00:00.000Z', horaInicio: '10:00', horaFin: '11:00', duracionMinutos: 60,
  estado: 'PENDIENTE', especialidad: 'Pruebas', especialistaId: 'esp-1',
  paciente: { nombres: 'Paciente', apellidos: 'Demo' }, especialista: { nombres: 'Ana', apellidos: 'Ficticio' },
};

beforeAll(() => {
  // jsdom no implementa <dialog>.
  HTMLDialogElement.prototype.showModal = jest.fn(function (this: HTMLDialogElement) { this.setAttribute('open', ''); });
  HTMLDialogElement.prototype.close = jest.fn(function (this: HTMLDialogElement) { this.removeAttribute('open'); });
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(especialistasApi.getAll).mockResolvedValue([
    persona('esp-1', 'Ana'),
    persona('esp-2', 'Berta', { estado: 'SUSPENDIDO_TEMPORAL' }),
  ] as never);
});

it('muestra también a los suspendidos para poder reactivarlos', async () => {
  render(<BloquesIndividualesPage />);

  const fila = (await screen.findByText(/Berta/)).closest('tr')!;
  expect(within(fila).getByRole('button', { name: /Reactivar/ })).toBeInTheDocument();
  expect(especialistasApi.getAll).toHaveBeenCalledWith(undefined);
});

it('con citas pendientes pide motivo, las cancela y completa la suspensión sin rellenar de nuevo', async () => {
  jest.mocked(especialistasApi.updateEstado)
    .mockRejectedValueOnce(new ApiError({ statusCode: 400, codigo: 'CITAS_PENDIENTES', citas: [cita], message: 'Hay citas' }))
    .mockResolvedValueOnce({} as never);
  render(<BloquesIndividualesPage />);
  const fila = (await screen.findByText(/Ana/)).closest('tr')!;
  fireEvent.click(within(fila).getByRole('button', { name: /Suspender/ }));
  fireEvent.change(screen.getByLabelText('Fecha inicio'), { target: { value: '2099-01-10' } });
  fireEvent.click(screen.getByLabelText('Indefinido (sin fecha de fin)'));
  await act(async () => { fireEvent.click(screen.getAllByRole('button', { name: 'Suspender' }).at(-1)!); });

  const dialogo = screen.getByRole('dialog', { name: 'Citas pendientes encontradas' });
  expect(dialogo).toHaveTextContent('Paciente');
  expect(within(dialogo).queryByRole('button', { name: /todas formas/i })).not.toBeInTheDocument();
  const cancelar = within(dialogo).getByRole('button', { name: /Cancelar citas y suspender/ });
  expect(cancelar).toBeDisabled();
  fireEvent.change(within(dialogo).getByRole('textbox'), { target: { value: 'Licencia' } });
  await act(async () => { fireEvent.click(cancelar); });

  expect(especialistasApi.updateEstado).toHaveBeenLastCalledWith('usuario-esp-1', {
    estado: 'SUSPENDIDO_TEMPORAL', fechaInicioSuspension: '2099-01-10', fechaFinSuspension: undefined,
    motivo: 'Licencia', cancelarCitas: true,
  });
  expect(toast.success).toHaveBeenCalledWith('Especialista suspendido temporalmente');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
