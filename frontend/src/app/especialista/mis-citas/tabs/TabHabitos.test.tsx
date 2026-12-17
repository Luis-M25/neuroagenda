import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '@/lib/api/client';
import TabHabitos from './TabHabitos';

jest.mock('@/lib/api/client', () => ({ apiClient: jest.fn() }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

it('agrega un hábito con nombre y descripción, y lee bien los antiguos', async () => {
  const api = jest.mocked(apiClient);
  api.mockResolvedValueOnce([{ id: 'anterior', tipo: 'TABACO', afirmativo: false }])
    .mockResolvedValueOnce({ id: 'nuevo', tipo: 'Camina', afirmativo: true, observacion: '30 minutos al día' });

  render(<TabHabitos pacienteId="paciente-prueba" editable />);
  const nombre = await screen.findByRole('textbox', { name: 'Nombre del hábito' });
  expect(screen.getByText('Tabaco')).toBeInTheDocument();
  expect(screen.getByText('No')).toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();

  fireEvent.change(nombre, { target: { value: 'Camina' } });
  fireEvent.change(screen.getByRole('textbox', { name: 'Descripción' }), { target: { value: '30 minutos al día' } });
  fireEvent.click(screen.getByRole('button', { name: 'Agregar hábito' }));

  await waitFor(() => expect(screen.getByText('30 minutos al día')).toBeInTheDocument());
  expect(nombre).toHaveValue('');
  expect(JSON.parse(String(api.mock.calls[1][1]?.body))).toEqual({ tipo: 'Camina', observacion: '30 minutos al día' });
});
