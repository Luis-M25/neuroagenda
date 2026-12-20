import { fireEvent, render, screen, within } from '@testing-library/react';
import { registrosApi } from '@/lib/api/auditoria.api';
import { getSession } from '@/lib/session';
import { BotonRegistro } from './BotonRegistro';

jest.mock('@/lib/api/auditoria.api', () => ({ registrosApi: { registro: jest.fn() } }));
jest.mock('@/lib/session', () => {
  const sesion = { user: null as unknown, accessToken: null };
  return { getSession: () => sesion, getServerSession: () => sesion, subscribeToSession: () => () => {} };
});

const consultar = jest.mocked(registrosApi.registro);
const iniciarSesion = (rol: string) => { getSession().user = { id: 'u', rol } as never; };

beforeAll(() => {
  // jsdom no implementa el diálogo nativo.
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) { this.removeAttribute('open'); };
});

const evento = (id: string, accion: string, fecha: string, cambios: object) => ({
  id, accion, fecha, entidad: 'Cita', entidadId: 'cita-1', sobre: [], motivo: null, detalle: null,
  antes: null, despues: null, restringido: false,
  quien: { nombre: 'Persona Ficticia', correo: 'persona@example.test', rol: 'ADMISION' }, ...cambios,
});

const datos = { id: 'cita-1', motivo: 'Control', canceladaPor: 'ADMIN', motivoCancelacion: 'Viaje del paciente' };
const abrir = () => {
  render(<BotonRegistro entidad="Cita" id="cita-1" titulo="cita del 5 de marzo" datos={datos} />);
  fireEvent.click(screen.getByRole('button', { name: 'Ver cita del 5 de marzo' }));
  return screen.getByRole('dialog', { name: 'cita del 5 de marzo' });
};

beforeEach(() => jest.resetAllMocks());

it('muestra a la cuenta administrativa los datos y el historial en orden, con fecha, hora y antes y después', async () => {
  iniciarSesion('ADMIN');
  consultar.mockResolvedValue({ datos: { lugar: 'Consultorio 2' }, eventos: [
    evento('1', 'CREAR_CITA', '2026-12-01T15:30:00.000Z', {}),
    evento('2', 'EDITAR_CITA', '2026-12-02T16:00:00.000Z', { antes: { horaInicio: '08:00' }, despues: { horaInicio: '09:00' } }),
  ] });

  const dialogo = abrir();
  const historial = await within(dialogo).findByRole('list');
  const [creacion, edicion] = within(historial).getAllByRole('listitem');

  expect(consultar).toHaveBeenCalledWith('Cita', 'cita-1', expect.anything());
  expect(within(dialogo).getByText('Consultorio 2')).toBeInTheDocument();
  expect(creacion).toHaveTextContent('Crear cita');
  expect(creacion).toHaveTextContent(/10:30/);
  expect(creacion).toHaveTextContent('persona@example.test');
  expect(edicion).toHaveTextContent(/Antes:\s*Hora de inicio:\s*08:00/);
  expect(edicion).toHaveTextContent(/Después:\s*Hora de inicio:\s*09:00/);
  fireEvent.click(within(dialogo).getByRole('button', { name: 'Cerrar' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

it.each(['ESPECIALISTA', 'ENFERMERO', 'PORTERO', 'AUDITOR'])('no muestra el ojo a la cuenta %s', (rol) => {
  iniciarSesion(rol);
  render(<BotonRegistro entidad="Cita" id="cita-1" titulo="cita del 5 de marzo" datos={datos} />);

  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(consultar).not.toHaveBeenCalled();
});
