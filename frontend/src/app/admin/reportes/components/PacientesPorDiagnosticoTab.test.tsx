import { fireEvent, render, screen, within } from '@testing-library/react';
import { reportesApi } from '@/lib/api/reportes.api';
import { PacientesPorDiagnosticoTab } from './PacientesPorDiagnosticoTab';

jest.mock('@/lib/api/reportes.api', () => ({
  reportesApi: { getOpcionesDiagnosticos: jest.fn(), getResumenDiagnosticos: jest.fn(), getPacientesPorDiagnostico: jest.fn() },
}));

afterEach(() => {
  jest.clearAllMocks();
  jest.useRealTimers();
});

it('carga el mes de Ecuador y aplica los mismos filtros al resumen y a los pacientes', async () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-12-01T03:30:00Z'));
  const rango = { fechaInicio: '2026-11-01', fechaFin: '2026-11-30' };
  jest.mocked(reportesApi.getOpcionesDiagnosticos).mockResolvedValue({
    especialidades: ['Neurología', 'Laboratorio'],
    especialistas: [
      { id: 'esp-1', nombre: 'Especialista A', especialidad: 'Neurología' },
      { id: 'esp-2', nombre: 'Especialista B', especialidad: 'Laboratorio' },
    ],
    diagnosticos: [{ sistema: 'CIE10', codigo: 'Z00', nombre: 'Examen general' }],
  });
  jest.mocked(reportesApi.getResumenDiagnosticos).mockResolvedValue({
    totalPeriodo: 8,
    totalCoincidencias: 8,
    diagnosticos: [{ sistema: 'CIE10', codigo: 'Z00', nombre: 'Examen general', pacientes: 2 }],
    especialidades: [{ nombre: 'Neurología', pacientes: 4 }],
    estados: [{ nombre: 'DEFINITIVO', pacientes: 6 }],
  });
  jest.mocked(reportesApi.getPacientesPorDiagnostico).mockResolvedValue({
    totalPeriodo: 8, total: 2, porcentaje: 25, page: 1, limit: 50,
    items: [{ id: 'p1', nombres: 'Ana', apellidos: 'Prueba', numeroIdentificacion: 'FIC01' }],
  });

  render(<PacientesPorDiagnosticoTab />);

  expect(screen.getByLabelText('Desde')).toHaveValue(rango.fechaInicio);
  expect(screen.getByLabelText('Hasta')).toHaveValue(rango.fechaFin);
  expect(reportesApi.getResumenDiagnosticos).toHaveBeenCalledWith(rango, expect.any(AbortSignal));
  const grafica = await screen.findByRole('list', { name: 'Por especialidad' });
  expect(within(grafica).getByRole('listitem')).toHaveTextContent(/Neurología.*4 · 50\s*%/);
  expect(screen.getByRole('list', { name: 'Por diagnóstico' })).toHaveTextContent(/Examen general.*25\s*%/);
  expect(screen.getByRole('list', { name: 'Por estado del diagnóstico' })).toHaveTextContent(/DEFINITIVO.*75\s*%/);

  fireEvent.change(screen.getByLabelText('Especialidad'), { target: { value: 'Neurología' } });
  expect(within(screen.getByLabelText('Especialista')).queryByText('Especialista B')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Especialista'), { target: { value: 'esp-1' } });
  fireEvent.change(screen.getByLabelText('Sistema diagnóstico'), { target: { value: 'CIE10' } });
  fireEvent.change(screen.getByLabelText('Buscar diagnóstico'), { target: { value: 'examen' } });
  fireEvent.change(screen.getByLabelText('Diagnóstico', { exact: true }), { target: { value: 'CIE10:Z00' } });
  fireEvent.change(screen.getByLabelText('Estado del diagnóstico'), { target: { value: 'DEFINITIVO' } });
  fireEvent.change(screen.getByLabelText('Firma de la historia clínica'), { target: { value: 'FIRMADA' } });
  expect(reportesApi.getPacientesPorDiagnostico).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
  expect(await screen.findByRole('cell', { name: 'Prueba, Ana' })).toBeInTheDocument();
  const filtros = {
    ...rango, especialidad: 'Neurología', especialistaId: 'esp-1', sistemaFiltro: 'CIE10', sistema: 'CIE10',
    codigo: 'Z00', estado: 'DEFINITIVO', firma: 'FIRMADA',
  };
  expect(reportesApi.getResumenDiagnosticos).toHaveBeenLastCalledWith(filtros, expect.any(AbortSignal));
  expect(reportesApi.getPacientesPorDiagnostico).toHaveBeenCalledWith(
    { ...filtros, page: 1 }, expect.any(AbortSignal),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Restablecer' }));
  expect(reportesApi.getResumenDiagnosticos).toHaveBeenLastCalledWith(rango, expect.any(AbortSignal));
  expect(await screen.findByRole('button', { name: /Ver pacientes: Neurología/ })).toBeInTheDocument();
  expect(screen.queryByRole('table')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /Ver pacientes: Neurología/ }));
  expect(await screen.findByRole('cell', { name: 'Prueba, Ana' })).toBeInTheDocument();
  expect(reportesApi.getPacientesPorDiagnostico).toHaveBeenLastCalledWith(
    { ...rango, especialidad: 'Neurología', page: 1 }, expect.any(AbortSignal),
  );
});
