import { act, fireEvent, render, screen } from '@testing-library/react';
import { pacientesApi } from '@/lib/api-client';
import { generatePassword } from '@/lib/utils';
import { meetsBackendPasswordPolicy } from '@/lib/validators';
import PacientesPage from './page';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
jest.mock('@/lib/api-client', () => ({
  pacientesApi: { getAll: jest.fn(async () => []), findByIdentificacion: jest.fn(async () => null) },
  citasApi: { getAll: jest.fn(async () => []) },
}));
jest.mock('@/lib/use-permission', () => ({ requirePermission: () => true }));
jest.mock('@/lib/auth', () => ({ getUser: () => null }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const buscar = jest.mocked(pacientesApi.findByIdentificacion);

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = jest.fn(function (this: HTMLDialogElement) { this.setAttribute('open', ''); });
  HTMLDialogElement.prototype.close = jest.fn(function (this: HTMLDialogElement) { this.removeAttribute('open'); });
});
afterEach(() => jest.useRealTimers());

const numero = () => screen.getByLabelText(/^Número ID/, { selector: 'input' });
const escribir = (value: string) => fireEvent.change(numero(), { target: { value } });
const tipo = (value: string) => fireEvent.change(document.querySelector('select[name="tipoIdentificacion"]')!, { target: { value } });
const esperar = () => act(async () => { jest.advanceTimersByTime(400); });

it('valida el número al escribir y al cambiar el tipo, y consulta el duplicado con pausa', async () => {
  render(<PacientesPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Nuevo paciente' }));
  jest.useFakeTimers();

  escribir('17100340');
  expect(screen.getByText('8 de 10 dígitos.')).toBeInTheDocument();
  escribir('1710034064');
  expect(screen.getByRole('alert')).toHaveTextContent('dígito verificador');
  await esperar();
  expect(buscar).not.toHaveBeenCalled();

  buscar.mockResolvedValue({ id: 'p1' } as never);
  escribir('1710034065');
  expect(screen.getByText('Verificando identificación…')).toBeInTheDocument();
  expect(buscar).not.toHaveBeenCalled();
  await esperar();
  expect(buscar).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('alert')).toHaveTextContent('Ya existe un paciente registrado con esta cédula');

  escribir('');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.queryByText('Verificando identificación…')).not.toBeInTheDocument();

  tipo('PASAPORTE');
  escribir('AB12345');
  await esperar();
  expect(screen.getByRole('alert')).toHaveTextContent('con este pasaporte');

  tipo('CEDULA');
  expect(screen.getByRole('alert')).toHaveTextContent('10 dígitos');
});

it('la contraseña generada siempre cumple la política del backend', () => {
  for (let i = 0; i < 3000; i++) expect(meetsBackendPasswordPolicy(generatePassword(8))).toBe(true);
});
