import { TextEncoder } from 'node:util';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { usuariosApi } from '@/lib/api/usuarios.api';
import { AccionesCuenta } from './AccionesCuenta';

jest.mock('@/lib/auth-context', () => ({ useAuth: () => ({ user: { id: 'yo', rol: 'ADMIN' } }) }));
jest.mock('@/lib/api/usuarios.api', () => ({ usuariosApi: { restablecerPassword: jest.fn(), cambiarEstado: jest.fn() } }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

beforeAll(() => {
  // jsdom no trae TextEncoder; el navegador sí.
  Object.assign(globalThis, { TextEncoder });
  HTMLDialogElement.prototype.showModal = jest.fn(function (this: HTMLDialogElement) { this.setAttribute('open', ''); });
  HTMLDialogElement.prototype.close = jest.fn(function (this: HTMLDialogElement) { this.removeAttribute('open'); });
});

const abrir = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Más acciones' }));
  fireEvent.click(screen.getByRole('button', { name: 'Restablecer contraseña' }));
};
const clave = () => screen.getByLabelText(/^Nueva contraseña/, { selector: 'input' });
const confirmacion = () => screen.getByLabelText(/^Confirmar contraseña/, { selector: 'input' });
const escribir = (campo: HTMLElement, value: string) => fireEvent.change(campo, { target: { value } });

it('valida la contraseña y la confirmación mientras se escriben, y se limpia al reabrir', async () => {
  render(<AccionesCuenta cuenta={{ id: 'otra' }} nombre="Ana" onCambio={jest.fn()} />);
  abrir();

  escribir(clave(), 'abcdefgh');
  expect(screen.getByRole('alert')).toHaveTextContent('una mayúscula');
  escribir(clave(), 'Abcdef1!');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();

  escribir(confirmacion(), 'Abc');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  escribir(confirmacion(), 'Abx');
  expect(screen.getByRole('alert')).toHaveTextContent('Las contraseñas no coinciden.');
  expect(confirmacion()).toHaveAttribute('aria-invalid', 'true');
  escribir(confirmacion(), 'Abcdef1!');
  expect(screen.getByText('Las contraseñas coinciden.')).toBeInTheDocument();

  escribir(clave(), `Aa1!${'x'.repeat(70)}`);
  expect(screen.getAllByRole('alert')[0]).toHaveTextContent('72 bytes');
  fireEvent.click(screen.getByRole('button', { name: 'Restablecer' }));
  expect(usuariosApi.restablecerPassword).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
  abrir();
  expect(clave()).toHaveValue('');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();

  escribir(clave(), 'Abcdef1!');
  escribir(confirmacion(), 'Abcdef1!');
  fireEvent.click(screen.getByRole('button', { name: 'Restablecer' }));
  await waitFor(() => expect(usuariosApi.restablecerPassword).toHaveBeenCalledWith('otra', 'Abcdef1!'));
});
