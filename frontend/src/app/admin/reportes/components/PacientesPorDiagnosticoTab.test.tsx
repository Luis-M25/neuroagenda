import { fireEvent, render, screen, within } from '@testing-library/react';
import { reportesApi } from '@/lib/api/reportes.api';
import { PacientesPorDiagnosticoTab } from './PacientesPorDiagnosticoTab';

jest.mock('@/lib/api/reportes.api', () => ({
  reportesApi: { getResumenDiagnosticos: jest.fn(), getPacientesPorDiagnostico: jest.fn() },
}));

afterEach(() => {
  jest.clearAllMocks();
  jest.useRealTimers();
});

it('carga el mes de Ecuador al abrir y permite consultar pacientes desde el resumen', async () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-12-01T03:30:00Z'));
  const rango = { fechaInicio: '2026-11-01', fechaFin: '2026-11-30' };
  jest.mocked(reportesApi.getResumenDiagnosticos).mockResolvedValue({
    totalPeriodo: 8,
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

  fireEvent.change(screen.getByLabelText('Diagnóstico'), { target: { value: 'CIE10:Z00' } });
  expect(await screen.findByRole('cell', { name: 'Prueba, Ana' })).toBeInTheDocument();
  expect(reportesApi.getPacientesPorDiagnostico).toHaveBeenCalledWith(
    { ...rango, sistema: 'CIE10', codigo: 'Z00', page: 1 }, expect.any(AbortSignal),
  );
});
