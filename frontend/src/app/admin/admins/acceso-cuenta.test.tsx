import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { adminsApi } from '@/lib/api-client';
import type { AccesoDeCuentas, Admin } from '@/types/admin';
import { ModalAdministrador } from './ModalAdministrador';
import { TablaAdministradores } from './TablaAdministradores';

jest.mock('@/lib/api-client', () => ({ adminsApi: { create: jest.fn(), update: jest.fn(), getAcceso: jest.fn() } }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('../components/AccionesCuenta', () => ({
  AccionesCuenta: ({ cuenta }: { cuenta: { id: string; rol?: string } }) => <span data-testid={`acciones-${cuenta.id}`}>{cuenta.rol}</span>,
}));

const verPacientes = { clave: 'ver_pacientes', nombre: 'Ver pacientes', categoria: 'Pacientes' };
const crearCita = { clave: 'crear_cita', nombre: 'Crear citas', categoria: 'Citas' };
const gestionar = { clave: 'gestionar_permisos', nombre: 'Gestionar permisos por rol', categoria: 'Administración' };

const respuesta = (cambios: Partial<AccesoDeCuentas> = {}): AccesoDeCuentas => ({
  bloqueo: null,
  puedeEditarRoles: true,
  opciones: [
    { clave: 'ADMISION', accesoTotal: false, permisos: [crearCita, verPacientes] },
    { clave: 'ADMIN', accesoTotal: true, permisos: [gestionar, crearCita, verPacientes] },
  ],
  actual: null,
  ...cambios,
});

const ficha = {
  nombres: 'ANA MARÍA', apellidos: 'del pozo VERA', tipoIdentificacion: 'CEDULA',
  numeroIdentificacion: '1710034065', telefono: '0991234567',
};
const cuenta = { id: 'a1', email: 'a@example.test', rol: 'ADMISION', acceso: 'ADMISION' as const, administracion: ficha };

const abrir = (admin: Admin | null = null, onGuardado = jest.fn()) =>
  render(<ModalAdministrador admin={admin} onClose={jest.fn()} onGuardado={onGuardado} />);
const opcion = (nombre: RegExp) => screen.getByRole('radio', { name: nombre });
const escribir = (nombre: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(nombre, { selector: 'input' }), { target: { value } });

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(adminsApi.getAcceso).mockResolvedValue(respuesta());
});

it('muestra los permisos agrupados del tipo elegido y crea un administrador sin salir del formulario', async () => {
  const onGuardado = jest.fn();
  abrir(null, onGuardado);

  const citas = await screen.findByRole('region', { name: 'Citas' });
  expect(within(citas).getByText('Crear citas')).toBeInTheDocument();
  expect(screen.getByText('Esta cuenta podrá (2):')).toBeInTheDocument();
  expect(opcion(/^Admisión/)).toBeChecked();
  expect(screen.getByRole('link', { name: /otra pestaña/ })).toHaveAttribute('target', '_blank');

  escribir(/^Nombres/, 'ana');
  fireEvent.click(opcion(/^Administrador/));
  expect(screen.getByText('Puede usar todas las funciones (3). Ver la lista')).toBeInTheDocument();
  expect(screen.getByText(/no se puede desactivar/)).toBeInTheDocument();
  expect(screen.getByLabelText(/^Nombres/, { selector: 'input' })).toHaveValue('ana');

  escribir(/^Apellidos/, 'luna');
  escribir(/^Número ID/, '1710034065');
  escribir(/^Teléfono/, '0991234567');
  escribir(/^Correo/, 'ana@example.test');
  escribir(/^Contraseña/, 'Ficticia1!');
  fireEvent.click(screen.getByRole('button', { name: 'Crear' }));

  await waitFor(() => expect(onGuardado).toHaveBeenCalled());
  expect(adminsApi.create).toHaveBeenCalledWith(expect.objectContaining({ nombres: 'Ana', rolAcceso: 'ADMIN' }));
});

it('al editar carga nombre propio, muestra el acceso actual y envía el acceso solo si cambia', async () => {
  jest.mocked(adminsApi.getAcceso).mockResolvedValue(respuesta({ actual: { acceso: 'ADMISION', permisos: [crearCita] } }));
  const onGuardado = jest.fn();
  abrir(cuenta, onGuardado);

  expect(screen.getByLabelText(/^Nombres/, { selector: 'input' })).toHaveValue('Ana María');
  expect(screen.getByLabelText(/^Apellidos/, { selector: 'input' })).toHaveValue('Del Pozo Vera');
  await screen.findByText('Esta cuenta podrá (2):');
  expect(adminsApi.getAcceso).toHaveBeenCalledWith('a1');

  fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
  await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(1));
  expect(jest.mocked(adminsApi.update).mock.calls[0][1]).not.toHaveProperty('rolAcceso');

  await waitFor(() => expect(screen.getByRole('button', { name: 'Actualizar' })).toBeEnabled());
  fireEvent.click(opcion(/^Administrador/));
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }));
  await waitFor(() => expect(onGuardado).toHaveBeenCalledTimes(2));
  expect(jest.mocked(adminsApi.update).mock.calls[1][1]).toHaveProperty('rolAcceso', 'ADMIN');
});

it('sin permiso para asignar muestra lo que podrá hacer, pero no deja cambiarlo', async () => {
  jest.mocked(adminsApi.getAcceso).mockResolvedValue(respuesta({
    bloqueo: 'Solo quien gestiona los permisos puede cambiar el acceso.', puedeEditarRoles: false,
  }));
  abrir();

  expect(await screen.findByText(/Solo quien gestiona los permisos/)).toBeInTheDocument();
  expect(opcion(/^Administrador/)).toBeDisabled();
  expect(screen.getByText('Ver pacientes')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /otra pestaña/ })).not.toBeInTheDocument();
});

it('conserva los permisos personalizados mientras no se elija otro tipo', async () => {
  jest.mocked(adminsApi.getAcceso).mockResolvedValue(respuesta({ actual: { acceso: 'PERSONALIZADO', permisos: [verPacientes] } }));
  abrir({ ...cuenta, acceso: 'PERSONALIZADO' });

  expect(await screen.findByText('Esta cuenta podrá (1):')).toBeInTheDocument();
  expect(opcion(/^Permisos personalizados/)).toBeChecked();
  fireEvent.click(opcion(/^Admisión/));
  expect(screen.getByText('Esta cuenta podrá (2):')).toBeInTheDocument();
});

it('vuelve a pedir los permisos al regresar de editar el rol, sin perder lo escrito', async () => {
  abrir();
  await screen.findByText('Esta cuenta podrá (2):');
  escribir(/^Nombres/, 'Ana');
  jest.mocked(adminsApi.getAcceso).mockResolvedValue(respuesta({
    opciones: [{ clave: 'ADMISION', accesoTotal: false, permisos: [verPacientes] }],
  }));

  fireEvent.focus(window);

  expect(await screen.findByText('Esta cuenta podrá (1):')).toBeInTheDocument();
  expect(screen.getByLabelText(/^Nombres/, { selector: 'input' })).toHaveValue('Ana');
});

it('si no cargan los permisos, avisa y permite reintentar', async () => {
  jest.mocked(adminsApi.getAcceso).mockRejectedValueOnce(new Error('Sin conexión'));
  abrir();

  expect(await screen.findByText(/Sin conexión/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
  expect(await screen.findByText('Esta cuenta podrá (2):')).toBeInTheDocument();
});

it('la tabla distingue el acceso y no ofrece desactivar a quien tiene acceso total', () => {
  render(<TablaAdministradores onEditar={jest.fn()} onEliminar={jest.fn()} onCambioCuenta={jest.fn()} admins={[
    { ...cuenta, id: 't1', acceso: 'ADMIN' }, { ...cuenta, id: 't2', acceso: 'PERSONALIZADO' },
  ]} />);

  expect(screen.getByText('Administrador')).toBeInTheDocument();
  expect(screen.getByText('Admisión (personalizado)')).toBeInTheDocument();
  expect(screen.getByTestId('acciones-t1')).toHaveTextContent('ADMIN');
  expect(screen.getByTestId('acciones-t2')).toHaveTextContent('ADMISION');
});
