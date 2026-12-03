import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '@/lib/api/client';
import TabHabitos from './TabHabitos';

jest.mock('@/lib/api/client', () => ({ apiClient: jest.fn() }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

it('guarda texto libre y, si una fila falla, solo reintenta la que queda pendiente', async () => {
  const api = jest.mocked(apiClient);
  api.mockResolvedValueOnce([{ id: 'anterior', tipo: 'TABACO', afirmativo: false }])
    .mockResolvedValueOnce({ id: 'primero', tipo: 'Camina a diario', afirmativo: true })
    .mockRejectedValueOnce(new Error('No se guardó la segunda fila'))
    .mockResolvedValueOnce({ id: 'segundo', tipo: 'Prefiere hacer ejercicio en casa', afirmativo: true });

  render(<TabHabitos pacienteId="paciente-prueba" editable />);
  const primera = await screen.findByRole('textbox', { name: /A\)/ });
  expect(screen.getByText('Tabaco')).toBeInTheDocument();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

  fireEvent.change(primera, { target: { value: 'Camina a diario' } });
  fireEvent.click(screen.getByRole('button', { name: 'Agregar fila' }));
  fireEvent.change(screen.getByRole('textbox', { name: /B\)/ }), {
    target: { value: 'Prefiere hacer ejercicio en casa' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Guardar hábitos' }));

  const guardado = await screen.findByText('Camina a diario');
  expect(guardado).toBeInTheDocument();
  const botonGuardar = screen.getByRole('button', { name: 'Guardar hábitos' });
  expect(screen.getAllByRole('textbox')).toHaveLength(1);
  expect(screen.getByRole('textbox')).toHaveValue('Prefiere hacer ejercicio en casa');
  fireEvent.click(botonGuardar);
  await waitFor(() => expect(screen.getByText('Prefiere hacer ejercicio en casa')).toBeInTheDocument());

  const enviados = api.mock.calls.filter(([, opciones]) => opciones?.method === 'POST')
    .map(([, opciones]) => JSON.parse(String(opciones?.body)).tipo);
  expect(enviados).toEqual(['Camina a diario', 'Prefiere hacer ejercicio en casa', 'Prefiere hacer ejercicio en casa']);
});
