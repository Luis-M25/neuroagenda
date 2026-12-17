import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { citasApi } from '@/lib/api/citas.api';
import { especialistasApi } from '@/lib/api/especialistas.api';
import { horariosApi } from '@/lib/api/horarios.api';
import { ApiError } from '@/lib/api/client';
import { CitasPendientesAlert } from './CitasPendientesAlert';
import { afectacion, useCitasPendientes, type SolicitudBloqueo } from './bloqueo/citas-pendientes';

jest.mock('next/dynamic', () => () => jest.requireActual('./bloqueo/ReagendarCitasAfectadas').default);
jest.mock('@/lib/api/especialistas.api', () => ({ especialistasApi: { getAll: jest.fn() } }));
jest.mock('@/lib/api/horarios.api', () => ({ horariosApi: { getDisponibles: jest.fn(async () => []) } }));
jest.mock('@/lib/api/citas.api', () => ({ citasApi: { getAll: jest.fn(), update: jest.fn(), updateEstado: jest.fn() } }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn() } }));

const cita = (id: string, fecha: string) => ({
  id, fecha: `${fecha}T05:00:00.000Z`, horaInicio: '10:00', horaFin: '11:00', duracionMinutos: 60,
  estado: 'PENDIENTE', especialidad: 'Pruebas', especialistaId: 'esp-1',
  paciente: { nombres: 'Paciente', apellidos: id }, especialista: { nombres: 'Ana', apellidos: 'Ficticio' },
});

beforeAll(() => {
  // jsdom no implementa <dialog>.
  HTMLDialogElement.prototype.showModal = jest.fn(function (this: HTMLDialogElement) { this.setAttribute('open', ''); });
  HTMLDialogElement.prototype.close = jest.fn(function (this: HTMLDialogElement) { this.removeAttribute('open'); });
});

function Prueba({ solicitud }: { solicitud: SolicitudBloqueo }) {
  const control = useCitasPendientes();
  return (
    <>
      <button onClick={() => control.intentar(solicitud)}>Bloquear</button>
      <CitasPendientesAlert control={control} />
    </>
  );
}

it('reagendar abre el reagendamiento del calendario con las citas de varios días', async () => {
  jest.mocked(especialistasApi.getAll).mockResolvedValue([
    { id: 'u1', especialista: { id: 'esp-1', nombres: 'Ana', apellidos: 'Ficticio', estado: 'HABILITADO' } },
  ] as never);
  const citas = [cita('uno', '2099-01-12'), cita('dos', '2099-01-13')];
  const enviar = jest.fn().mockRejectedValue(new ApiError({ statusCode: 400, codigo: 'CITAS_PENDIENTES', citas }));
  render(<Prueba solicitud={{ accion: 'bloquear', motivo: 'Congreso', afecta: afectacion(['esp-1'], '2099-01-12', '2099-01-13'), enviar }} />);

  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Bloquear' })); });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Reagendar citas/ })); });

  expect(await screen.findByText('Reagendar / Anular citas afectadas')).toBeInTheDocument();
  expect(screen.getByText(/2 citas activas en las fechas afectadas/)).toBeInTheDocument();
  // Las citas ya vienen del intento de bloqueo: no se vuelve a consultar el día del calendario.
  expect(citasApi.getAll).not.toHaveBeenCalled();
});

it('sin fecha de regreso permite pasar las citas a un colega de la especialidad, también en automático', async () => {
  const persona = (id: string, nombres: string, especialidad: string) => ({
    id: `u-${id}`, especialista: { id, nombres, apellidos: 'Ficticio', especialidad, estado: 'HABILITADO' },
  });
  jest.mocked(especialistasApi.getAll).mockResolvedValue([
    persona('esp-1', 'Ana', 'Pruebas'), persona('esp-2', 'Berta', 'Pruebas'), persona('esp-3', 'Carla', 'Otra'),
  ] as never);
  const citas = [cita('uno', '2099-01-12'), cita('dos', '2099-01-13')];
  const enviar = jest.fn().mockRejectedValue(new ApiError({ statusCode: 400, codigo: 'CITAS_PENDIENTES', citas }));
  render(<Prueba solicitud={{ accion: 'suspender', motivo: 'Licencia', afecta: afectacion(['esp-1'], '2099-01-01'), enviar }} />);
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Bloquear' })); });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Reagendar citas/ })); });

  const todas = await screen.findByRole('combobox', { name: /Pasar todas las citas de/ });
  expect(screen.getByText(/sin fecha de regreso/)).toBeInTheDocument();
  expect(within(todas).queryByRole('option', { name: /Carla/ })).not.toBeInTheDocument();
  fireEvent.change(todas, { target: { value: 'esp-2' } });
  fireEvent.click(screen.getByRole('button', { name: /Reagendamiento automático/ }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Iniciar búsqueda automática/ })); });

  await waitFor(() => expect(horariosApi.getDisponibles).toHaveBeenCalledWith('esp-2', '2099-01-19'));
  expect(horariosApi.getDisponibles).not.toHaveBeenCalledWith('esp-1', expect.anything());
});
