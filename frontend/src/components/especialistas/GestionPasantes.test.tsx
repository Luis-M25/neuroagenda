import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { pasantesApi } from '@/lib/api/pasantes.api';
import { GestionPasantes } from './GestionPasantes';

jest.mock('@/lib/api/pasantes.api', () => ({
  pasantesApi: { listar: jest.fn().mockResolvedValue([]), crear: jest.fn(), editar: jest.fn(), desactivar: jest.fn() },
}));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = jest.fn(function (this: HTMLDialogElement) { this.setAttribute('open', ''); });
  HTMLDialogElement.prototype.close = jest.fn(function (this: HTMLDialogElement) { this.removeAttribute('open'); });
});

const campo = (nombre: RegExp) => screen.getByLabelText(nombre, { selector: 'input' });
const escribir = (nombre: RegExp, value: string) => fireEvent.change(campo(nombre), { target: { value } });
const tipo = (value: string) => fireEvent.change(screen.getByRole('combobox'), { target: { value } });

it('valida cédula y pasaporte mientras se escriben y al cambiar de tipo', async () => {
  render(<GestionPasantes especialistaId="esp-1" habilitado />);
  await screen.findByText('No hay pasantes activos.');
  fireEvent.click(screen.getByRole('button', { name: 'Agregar pasante' }));
  const numero = /^Número de identificación/;

  escribir(/^Nombres/, 'ana');
  escribir(/^Apellidos/, 'paz');
  escribir(numero, '1710034064');
  expect(screen.getByRole('alert')).toHaveTextContent('dígito verificador');

  tipo('PASAPORTE');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  escribir(numero, 'AB-1');
  expect(screen.getByRole('alert')).toHaveTextContent('entre 6 y 20');
  fireEvent.click(screen.getByRole('button', { name: 'Guardar pasante' }));
  expect(pasantesApi.crear).not.toHaveBeenCalled();

  tipo('CEDULA');
  expect(screen.getByRole('alert')).toHaveTextContent('10 dígitos');
  escribir(numero, '1710034065');
  expect(screen.getByText('Cédula válida.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Guardar pasante' }));
  await waitFor(() => expect(pasantesApi.crear).toHaveBeenCalledWith('esp-1', {
    nombres: 'Ana', apellidos: 'Paz', tipoIdentificacion: 'CEDULA', numeroIdentificacion: '1710034065',
  }));
});
