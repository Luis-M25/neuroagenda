import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '@/lib/api-client';
import type { RegionExamen } from '@/types/examen-fisico';
import { ExamenFisico } from './ExamenFisico';

jest.mock('@/lib/api-client', () => ({ apiClient: jest.fn() }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const api = apiClient as jest.Mock;

function Atencion({ iniciales = [], editable = true }: { iniciales?: RegionExamen[]; editable?: boolean }) {
  const [regiones, setRegiones] = useState(iniciales);
  return <ExamenFisico consultaId="c1" regiones={regiones} editable={editable} onGuardado={setRegiones} />;
}

const enviado = () => JSON.parse(api.mock.calls.at(-1)[1].body).efRegiones;
const region = () => screen.getByRole('combobox', { name: 'Región' });
const opciones = () => Array.from((region() as HTMLSelectElement).options, (opcion) => opcion.text);

beforeEach(() => {
  api.mockReset().mockImplementation((_url, { body }) => Promise.resolve(JSON.parse(body)));
});

it('agrega una región, no permite repetirla, la corrige y la quita', async () => {
  render(<Atencion />);
  const agregar = screen.getByRole('button', { name: 'Agregar región' });
  expect(opciones()).toHaveLength(22);

  fireEvent.change(region(), { target: { value: 'Abdomen' } });
  expect(agregar).toBeDisabled();
  fireEvent.click(screen.getByRole('radio', { name: 'Con patología' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Descripción' }), { target: { value: 'Dolor' } });
  fireEvent.click(agregar);

  await screen.findByRole('button', { name: 'Corregir Abdomen' });
  expect(api.mock.calls[0][0]).toBe('/hce/consulta/c1');
  expect(enviado()).toEqual([{ region: 'Abdomen', conPatologia: true, descripcion: 'Dolor' }]);
  await waitFor(() => expect(region()).toHaveValue(''));
  expect(opciones()).not.toContain('Abdomen');

  fireEvent.click(screen.getByRole('button', { name: 'Corregir Abdomen' }));
  expect(region()).toBeDisabled();
  fireEvent.click(screen.getByRole('radio', { name: 'Sin patología' }));
  fireEvent.click(screen.getByRole('button', { name: 'Guardar corrección' }));
  await waitFor(() => expect(enviado()).toEqual([{ region: 'Abdomen', conPatologia: false, descripcion: 'Dolor' }]));

  await waitFor(() => expect(screen.getByRole('button', { name: 'Quitar Abdomen' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Quitar Abdomen' }));
  await screen.findByText('Aún no hay regiones registradas.');
  expect(enviado()).toEqual([]);
});

it('conserva lo escrito si no se pudo guardar', async () => {
  api.mockRejectedValue(new Error('La consulta se cerró o cambió'));
  render(<Atencion />);
  fireEvent.change(region(), { target: { value: 'Ojos' } });
  fireEvent.click(screen.getByRole('radio', { name: 'Sin patología' }));
  fireEvent.click(screen.getByRole('button', { name: 'Agregar región' }));

  await waitFor(() => expect(screen.getByRole('button', { name: 'Agregar región' })).toBeEnabled());
  expect(region()).toHaveValue('Ojos');
  expect(screen.queryByRole('button', { name: 'Corregir Ojos' })).not.toBeInTheDocument();
});

it('en una consulta que no se puede editar solo muestra lo registrado', () => {
  render(<Atencion editable={false} iniciales={[{ region: 'General', conPatologia: null, descripcion: 'Afebril' }]} />);

  expect(screen.getByText('Sin calificar')).toBeInTheDocument();
  expect(screen.getByText('Afebril')).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});
