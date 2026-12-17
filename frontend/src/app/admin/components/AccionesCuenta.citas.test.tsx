import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { usuariosApi } from '@/lib/api/usuarios.api';
import { feriadosApi } from '@/lib/api-client';
import { ApiError } from '@/lib/api/client';
import { AccionesCuenta } from './AccionesCuenta';
import FeriadosPage from '../feriados/page';

jest.mock('@/lib/auth-context', () => ({ useAuth: () => ({ user: { id: 'yo', rol: 'ADMIN' } }) }));
jest.mock('@/lib/api/usuarios.api', () => ({ usuariosApi: { cambiarEstado: jest.fn() } }));
jest.mock('@/lib/api-client', () => ({ feriadosApi: { getAll: jest.fn(async () => []), create: jest.fn() } }));
jest.mock('@/components/ui/confirmar', () => ({ confirmar: jest.fn(async () => true) }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const cita = {
  id: 'cita-1', fecha: '2099-01-12T05:00:00.000Z', horaInicio: '10:00', horaFin: '11:00', duracionMinutos: 60,
  estado: 'PENDIENTE', especialidad: 'Pruebas', especialistaId: 'esp-1',
  paciente: { nombres: 'Paciente', apellidos: 'Demo' }, especialista: { nombres: 'Ana', apellidos: 'Ficticio' },
};
const conCitas = () => new ApiError({ statusCode: 400, codigo: 'CITAS_PENDIENTES', citas: [cita], message: 'Hay citas' });

beforeAll(() => {
  // jsdom no implementa <dialog>.
  HTMLDialogElement.prototype.showModal = jest.fn(function (this: HTMLDialogElement) { this.setAttribute('open', ''); });
  HTMLDialogElement.prototype.close = jest.fn(function (this: HTMLDialogElement) { this.removeAttribute('open'); });
});

async function cancelarConMotivo(boton: RegExp) {
  const dialogo = screen.getByRole('dialog', { name: 'Citas pendientes encontradas' });
  expect(within(dialogo).getByRole('button', { name: boton })).toBeDisabled();
  fireEvent.change(within(dialogo).getByRole('textbox'), { target: { value: 'Decisión' } });
  await act(async () => { fireEvent.click(within(dialogo).getByRole('button', { name: boton })); });
}

it('al desactivar la cuenta de un especialista con citas pide motivo antes de cancelarlas', async () => {
  jest.mocked(usuariosApi.cambiarEstado).mockRejectedValueOnce(conCitas()).mockResolvedValue({ id: 'u1', activo: false });
  const onCambio = jest.fn();
  render(<AccionesCuenta cuenta={{ id: 'u1', especialista: { id: 'esp-1' } }} nombre="Ana" onCambio={onCambio} />);
  fireEvent.click(screen.getByRole('button', { name: 'Más acciones' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Desactivar cuenta' })); });
  expect(onCambio).not.toHaveBeenCalled();

  await cancelarConMotivo(/Cancelar citas y desactivar/);

  expect(usuariosApi.cambiarEstado).toHaveBeenLastCalledWith('u1', false, { cancelarCitas: true, motivo: 'Decisión' });
  expect(onCambio).toHaveBeenCalledWith('u1', false);
});

it('al crear un feriado sobre un día con citas abre el mismo diálogo y completa el registro', async () => {
  jest.mocked(feriadosApi.create).mockRejectedValueOnce(conCitas()).mockResolvedValue({} as never);
  const { container } = render(<FeriadosPage />);
  await screen.findByText('Sin feriados');
  fireEvent.change(container.querySelector('input[type="date"]')!, { target: { value: '2099-01-12' } });
  fireEvent.change(screen.getByPlaceholderText('Ej.: Año Nuevo'), { target: { value: 'Feriado ficticio' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Agregar feriado/ })); });

  await cancelarConMotivo(/Cancelar citas y registrar el feriado/);

  expect(feriadosApi.create).toHaveBeenLastCalledWith({
    fecha: '2099-01-12', nombre: 'Feriado ficticio', cancelarCitas: true, motivo: 'Decisión',
  });
});
