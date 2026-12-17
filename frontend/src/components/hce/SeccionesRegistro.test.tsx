import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { apiClient, authenticatedFetch } from '@/lib/api/client';
import { AlergiasPanel } from './AlergiasPanel';
import { ConsentimientosPanel } from './ConsentimientosPanel';
import { IndicacionesPanel } from './IndicacionesPanel';
import { VacunasPanel } from './VacunasPanel';

jest.mock('@/lib/api/client', () => ({ apiClient: jest.fn(), authenticatedFetch: jest.fn() }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

const api = jest.mocked(apiClient);
const escribir = (nombre: string, value: string) => fireEvent.change(screen.getByLabelText(nombre), { target: { value } });

beforeEach(() => jest.resetAllMocks());

it('alergias: solo nombre y descripción, sin mostrar valores que nadie eligió', async () => {
  const onAgregar = jest.fn().mockResolvedValue(undefined);
  render(<AlergiasPanel editable onAgregar={onAgregar} alergias={[
    { id: 'a', tipo: 'MEDICAMENTO', gravedad: 'LEVE', descripcion: 'Penicilina' },
    { id: 'b', tipo: 'ALIMENTO', gravedad: 'GRAVE', descripcion: 'Maní' },
    { id: 'c', nombre: 'Polen', descripcion: 'Estornudos', tipo: '', gravedad: '' },
  ]} />);
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.getAllByRole('textbox')).toHaveLength(2);
  expect(screen.getByText('Penicilina').parentElement).not.toHaveTextContent(/Medicamento|Leve/);
  expect(screen.getByText('Grave · Alimento')).toBeInTheDocument();
  expect(screen.getByText('Estornudos')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Agregar alergia' })).toBeDisabled();

  escribir('Nombre de la alergia', 'Látex');
  fireEvent.click(screen.getByRole('button', { name: 'Agregar alergia' }));
  await waitFor(() => expect(onAgregar).toHaveBeenCalledWith({ nombre: 'Látex', descripcion: '' }));
});

it('indicaciones: sin desplegable de tipo y conserva el que sí se eligió', async () => {
  api.mockResolvedValue({ id: 'nueva', nombre: 'Reposo relativo', descripcion: '48 horas', tipo: '' });
  const onChange = jest.fn();
  render(<IndicacionesPanel consultaId="consulta" editable onChange={onChange} indicaciones={[
    { id: 'a', tipo: 'RECOMENDACION', descripcion: 'Caminar' }, { id: 'b', tipo: 'DIETA', descripcion: 'Sin sal' },
  ]} />);
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.queryByText('Recomendación')).not.toBeInTheDocument();
  expect(screen.getByText('Dieta')).toBeInTheDocument();

  escribir('Nombre de la indicación', 'Reposo relativo');
  escribir('Descripción', '48 horas');
  fireEvent.click(screen.getByRole('button', { name: 'Agregar indicación' }));
  await waitFor(() => expect(onChange).toHaveBeenCalled());
  expect(api).toHaveBeenCalledWith('/hce/consulta/consulta/indicacion', {
    method: 'POST', body: JSON.stringify({ nombre: 'Reposo relativo', descripcion: '48 horas' }),
  });
});

it('vacunas: admite una fecha pasada, sin dosis ni lote, y muestra los ya guardados', async () => {
  api.mockResolvedValue({ id: 'nueva', nombre: 'Influenza', fecha: '2020-03-02T00:00:00.000Z' });
  render(<VacunasPanel pacienteId="paciente" editable onChange={jest.fn()}
    vacunas={[{ id: 'a', nombre: 'Tétanos', fecha: '2019-01-05T00:00:00.000Z', dosis: '2.ª dosis', lote: 'X1' }]} />);
  expect(screen.getByText(/2\.ª dosis · Lote X1/)).toBeInTheDocument();
  expect(screen.queryByLabelText('Dosis')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Lote')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Fecha de aplicación')).not.toHaveAttribute('min');

  escribir('Vacuna', 'Influenza');
  escribir('Fecha de aplicación', '2020-03-02');
  fireEvent.click(screen.getByRole('button', { name: 'Agregar vacuna' }));
  await waitFor(() => expect(api).toHaveBeenCalledWith('/hce/paciente/paciente/vacunas', {
    method: 'POST', body: JSON.stringify({ nombre: 'Influenza', fecha: '2020-03-02' }),
  }));
});

it('consentimientos: solo nombre y archivo, con descarga autenticada', async () => {
  api.mockResolvedValue({ id: 'nuevo', titulo: 'Terapia', tipo: '', firmado: false, adjunto: true });
  jest.mocked(authenticatedFetch).mockResolvedValue({ ok: false, json: async () => ({ message: 'No disponible' }) } as Response);
  const onChange = jest.fn();
  render(<ConsentimientosPanel consultaId="consulta" editable onChange={onChange} consentimientos={[
    { id: 'a', titulo: 'Escaneado', tipo: '', firmado: false, createdAt: '2026-12-01T00:00:00.000Z', storageKey: 'consentimientos/x.pdf' },
  ]} />);
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  expect(screen.queryByText(/Pendiente|Firmado/)).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Descargar Escaneado' }));
  await waitFor(() => expect(authenticatedFetch).toHaveBeenCalledWith('/hce/consulta/consulta/consentimientos/a/archivo', { cache: 'no-store' }));
  await waitFor(() => expect(screen.getByLabelText('Nombre del consentimiento')).toBeEnabled());

  escribir('Nombre del consentimiento', 'Terapia');
  expect(screen.getByRole('button', { name: 'Subir consentimiento' })).toBeDisabled();
  const archivo = new File(['%PDF-1.7'], 'firmado.pdf', { type: 'application/pdf' });
  fireEvent.change(screen.getByLabelText('Archivo'), { target: { files: [archivo] } });
  fireEvent.submit(screen.getByRole('button', { name: 'Subir consentimiento' }).closest('form')!);
  await waitFor(() => expect(onChange).toHaveBeenCalled());
  const enviado = api.mock.calls[0][1]?.body as FormData;
  expect(Array.from(enviado.keys())).toEqual(['titulo', 'archivo']);
});
