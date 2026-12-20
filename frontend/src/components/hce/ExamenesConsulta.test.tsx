import { randomUUID } from 'node:crypto';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient } from '@/lib/api/client';
import { ExamenesConsulta } from './ExamenesConsulta';

jest.mock('@/lib/api/client', () => ({ apiClient: jest.fn(), authenticatedFetch: jest.fn() }));

const guardar = jest.mocked(apiClient);

beforeAll(() => {
  if (!crypto.randomUUID) Object.defineProperty(crypto, 'randomUUID', { value: randomUUID });
});

beforeEach(() => jest.resetAllMocks());

it('exige nombre y resultado, y envía el PDF únicamente si fue seleccionado', async () => {
  const onGuardar = jest.fn();
  const examen = { id: 'prueba', nombre: 'Hemograma', resultado: 'Resultado ficticio' };
  guardar.mockResolvedValue(examen);
  render(<ExamenesConsulta consultaId="consulta-prueba" examenes={[]} editable ocupado={false} onGuardar={onGuardar} />);
  const boton = screen.getByRole('button', { name: 'Guardar examen' });
  expect(boton).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/Nombre del examen/), { target: { value: ' Hemograma ' } });
  expect(boton).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/^Resultados/), { target: { value: ' Resultado ficticio ' } });
  const adjunto = screen.getByLabelText(/PDF del resultado/);
  fireEvent.change(adjunto, { target: { files: [new File(['prueba'], 'resultado.txt')] } });
  expect(screen.getByRole('alert')).toHaveTextContent('PDF');
  expect(boton).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Quitar PDF' }));
  fireEvent.click(boton);
  await waitFor(() => expect(onGuardar).toHaveBeenCalledWith(examen));
  const [url, opciones] = guardar.mock.calls[0];
  expect(url).toBe('/hce/consulta/consulta-prueba/examenes/resultado');
  const body = opciones?.body as FormData;
  expect(body.get('nombre')).toBe('Hemograma');
  expect(body.get('resultado')).toBe('Resultado ficticio');
  expect(body.has('archivo')).toBe(false);
});

it('presenta un examen guardado sin habilitar la edición en una consulta cerrada', () => {
  render(<ExamenesConsulta consultaId="consulta-prueba" examenes={[
    { id: 'examen-prueba', nombre: 'Examen ficticio', resultado: 'Resultado ficticio', adjunto: true },
  ]} editable={false} ocupado={false} onGuardar={jest.fn()} />);
  expect(screen.getByRole('heading', { name: 'Examen ficticio' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Descargar PDF: Examen ficticio' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Guardar examen' })).not.toBeInTheDocument();
});

it('conserva los datos, el PDF y el identificador al reintentar un guardado', async () => {
  const examen = { id: 'prueba', nombre: 'Hemograma', resultado: 'Resultado ficticio', adjunto: true };
  guardar.mockRejectedValueOnce(new Error('Sin conexión')).mockResolvedValueOnce(examen);
  const onGuardar = jest.fn();
  render(<ExamenesConsulta consultaId="consulta-prueba" examenes={[]} editable ocupado={false} onGuardar={onGuardar} />);
  const pdf = new File(['%PDF-prueba'], 'resultado.pdf', { type: 'application/pdf' });
  fireEvent.change(screen.getByLabelText(/Nombre del examen/), { target: { value: examen.nombre } });
  fireEvent.change(screen.getByLabelText(/^Resultados/), { target: { value: examen.resultado } });
  fireEvent.change(screen.getByLabelText(/PDF del resultado/), { target: { files: [pdf] } });
  const boton = screen.getByRole('button', { name: 'Guardar examen' });
  fireEvent.click(boton);
  expect(boton).toBeDisabled();
  await waitFor(() => expect(boton).toBeEnabled());
  expect(onGuardar).not.toHaveBeenCalled();
  fireEvent.click(boton);
  await waitFor(() => expect(onGuardar).toHaveBeenCalledWith(examen));
  const [original, reintento] = guardar.mock.calls.map(([, opciones]) => opciones?.body as FormData);
  expect(original.get('id')).toBeTruthy();
  expect(reintento.get('id')).toBe(original.get('id'));
  expect(reintento.get('archivo')).toEqual(pdf);
  expect(reintento.get('resultado')).toBe(examen.resultado);
});
