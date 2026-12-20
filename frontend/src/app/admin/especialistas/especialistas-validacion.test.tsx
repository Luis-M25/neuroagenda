import { act, fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'sonner';
import EspecialistasPage from './page';

const registro = {
  id: 'u1',
  email: 'ana@uleam.edu.ec',
  especialista: {
    primerNombre: 'Ana', primerApellido: 'Paz', nombres: 'Ana', apellidos: 'Paz',
    tipoIdentificacion: 'CEDULA', numeroIdentificacion: '1710034065',
  },
};

jest.mock('@/lib/api-client', () => ({
  ApiError: class extends Error {},
  especialistasApi: { getAll: jest.fn(async () => [registro]), create: jest.fn(), update: jest.fn() },
  especialidadesApi: { getAll: jest.fn(async () => []) },
  consultoriosApi: { getAll: jest.fn(async () => []) },
  sedesApi: { getAll: jest.fn(async () => []) },
}));
jest.mock('@/lib/api/especialistas.api', () => ({ especialistasApi: { validarIdentificacion: jest.fn(async () => undefined) } }));
jest.mock('@/lib/use-permisos', () => ({ usePermisos: () => ({ can: () => true }) }));
jest.mock('@/lib/auth-context', () => ({ useAuth: () => ({ user: null }) }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const porNombre = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
const escribir = (name: string, value: string) => fireEvent.change(porNombre(name), { target: { value } });
const siguiente = () => fireEvent.click(screen.getByRole('button', { name: /Siguiente/ }));

afterEach(() => jest.useRealTimers());

it('al editar, valida el número mientras se escribe y al cambiar el tipo', async () => {
  render(<EspecialistasPage />);
  fireEvent.click(await screen.findByRole('button', { name: 'Editar' }));
  expect(screen.getByText('Cédula válida.')).toBeInTheDocument();

  escribir('numeroIdentificacion', '1710034064');
  expect(screen.getByRole('alert')).toHaveTextContent('dígito verificador');

  const tipo = document.querySelector<HTMLSelectElement>('select[name="tipoIdentificacion"]')!;
  fireEvent.change(tipo, { target: { value: 'PASAPORTE' } });
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.getByText('Formato de pasaporte válido.')).toBeInTheDocument();
});

it('muestra los requisitos en el paso de credenciales y no avanza con una contraseña débil', async () => {
  render(<EspecialistasPage />);
  await screen.findByRole('button', { name: 'Editar' });
  jest.useFakeTimers();
  fireEvent.click(screen.getByRole('button', { name: 'Nuevo especialista' }));
  escribir('primerNombre', 'Luis');
  escribir('primerApellido', 'Vera');
  escribir('numeroIdentificacion', '1710034065');
  await act(async () => { jest.advanceTimersByTime(400); });
  siguiente();
  escribir('emailInstitucional', 'luis@uleam.edu.ec');
  escribir('telefono', '0991234567');
  siguiente();

  // La contraseña generada cumple todos los requisitos.
  expect(screen.getByText('La contraseña cumple los requisitos.')).toBeInTheDocument();

  escribir('password', 'abcdefgh');
  expect(screen.getByRole('alert')).toHaveTextContent('una mayúscula');
  siguiente();
  expect(screen.getByRole('heading', { name: 'Credenciales' })).toBeInTheDocument();
  expect(toast.error).toHaveBeenCalledWith('La contraseña no cumple los requisitos');

  fireEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
  expect(porNombre('password')).toHaveAttribute('type', 'text');
  escribir('password', 'Abcdef1!');
  siguiente();
  expect(screen.getByRole('heading', { name: 'Datos profesionales' })).toBeInTheDocument();
});
