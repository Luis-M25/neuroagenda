import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { reportesApi } from '@/lib/api/reportes.api';
import type { AnaliticaDiagnosticos } from '@/types/diagnosticos-analitica';
import { PacientesPorDiagnosticoTab } from './PacientesPorDiagnosticoTab';

jest.mock('@/lib/api/reportes.api', () => ({
  reportesApi: {
    getAnaliticaDiagnosticos: jest.fn(), getFiltrosAnalitica: jest.fn(), buscarDiagnosticosReporte: jest.fn(),
    getRegistrosAnalitica: jest.fn(), exportarAnalitica: jest.fn(), getDemografiaDiagnosticos: jest.fn(),
  },
}));

const cie = { id: 'cie-1', codigo: 'Z00', sistema: 'CIE10', variante: '', nombre: 'Examen general',
  pacientes: 2, registros: 3, confirmados: 2, presuntivos: 1 } as const;
const dsm = { ...cie, id: 'dsm-1', sistema: 'DSM5', nombre: 'Otro diagnóstico', pacientes: 1, registros: 1, confirmados: 0 } as const;
const datos: AnaliticaDiagnosticos = {
  generadoEn: '2026-12-01T03:30:00Z', basePacientes: 3, total: { pacientes: 3, registros: 4, confirmados: 2, presuntivos: 2 },
  diagnosticos: [cie, dsm],
  sistemas: [{ nombre: 'CIE10', pacientes: 2, registros: 3 }, { nombre: 'DSM5', pacientes: 1, registros: 1 }],
  estados: [{ nombre: 'DEFINITIVO', pacientes: 2, registros: 2 }, { nombre: 'PRESUNTIVO', pacientes: 2, registros: 2 }],
  especialidades: [{ nombre: 'Neurología', pacientes: 3, registros: 4 }],
  especialistas: [], firmas: [], categorias: [], agrupacion: 'dia',
  tendencia: [{ desde: '2026-11-30', hasta: '2026-11-30', cie10: 3, dsm5: 1 }],
  demografia: { porEdad: [], porGenero: [], edadPromedio: null, cruceEdad: [], cruceGenero: [] },
};
const opciones = {
  especialidades: ['Neurología', 'Laboratorio'],
  especialistas: [
    { id: 'esp-1', nombre: 'Especialista A', especialidad: 'Neurología' },
    { id: 'esp-2', nombre: 'Especialista B', especialidad: 'Laboratorio' },
  ], generos: ['FEMENINO'],
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-12-01T03:30:00Z'));
  jest.mocked(reportesApi.getAnaliticaDiagnosticos).mockResolvedValue(datos);
  jest.mocked(reportesApi.getFiltrosAnalitica).mockResolvedValue(opciones);
  jest.mocked(reportesApi.buscarDiagnosticosReporte).mockResolvedValue([cie]);
  jest.mocked(reportesApi.getDemografiaDiagnosticos).mockResolvedValue({
    pacientes: 3, edadPromedio: 30, porGenero: [{ nombre: 'FEMENINO', pacientes: 3 }], porEdad: [{ nombre: '30-59', pacientes: 3 }],
  });
  jest.mocked(reportesApi.exportarAnalitica).mockResolvedValue({ filename: 'reporte.csv', headers: {} as Headers });
});

afterEach(() => {
  jest.clearAllMocks();
  jest.useRealTimers();
});

it('carga el mes de Ecuador, combina filtros con autocomplete de teclado y conserva la selección entre pestañas', async () => {
  const rango = { fechaInicio: '2026-11-01', fechaFin: '2026-11-30' };
  render(<PacientesPorDiagnosticoTab />);
  expect(screen.getByLabelText('Desde')).toHaveValue(rango.fechaInicio);
  expect(screen.getByLabelText('Hasta')).toHaveValue(rango.fechaFin);
  await screen.findByRole('heading', { name: 'Pacientes diagnosticados' });
  expect(reportesApi.getAnaliticaDiagnosticos).toHaveBeenCalledWith(rango, expect.any(AbortSignal));
  expect(screen.getByRole('img', { name: 'Sistema: CIE-10 3, DSM-5 1' })).toBeInTheDocument();
  await screen.findByRole('option', { name: 'Neurología' });
  fireEvent.change(screen.getByLabelText('Especialidad'), { target: { value: 'Neurología' } });
  expect(within(screen.getByLabelText('Especialista')).queryByText('Especialista B')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Especialista'), { target: { value: 'esp-1' } });
  fireEvent.click(within(screen.getByRole('group', { name: 'Sistema diagnóstico' })).getByRole('button', { name: 'CIE-10' }));
  // El botón de sistema se aplica de inmediato y conserva los demás cambios pendientes del formulario.
  expect(reportesApi.getAnaliticaDiagnosticos).toHaveBeenLastCalledWith({ ...rango, sistemaFiltro: 'CIE10' }, expect.any(AbortSignal));
  expect(screen.getByLabelText('Especialista')).toHaveValue('esp-1');
  const buscar = screen.getByRole('combobox', { name: 'Diagnóstico' });
  fireEvent.focus(buscar);
  fireEvent.change(buscar, { target: { value: 'examen' } });
  await screen.findByRole('option', { name: /Examen general/ });
  fireEvent.keyDown(buscar, { key: 'ArrowDown' });
  fireEvent.keyDown(buscar, { key: 'Enter' });
  expect((buscar as HTMLInputElement).value).toContain('Z00');
  fireEvent.click(screen.getByRole('button', { name: 'Filtros avanzados' }));
  fireEvent.change(screen.getByLabelText('Estado del diagnóstico'), { target: { value: 'DEFINITIVO' } });
  fireEvent.change(screen.getByLabelText('Firma de la historia clínica'), { target: { value: 'FIRMADA' } });
  expect(reportesApi.getAnaliticaDiagnosticos).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
  const filtros = { ...rango, especialidad: 'Neurología', especialistaId: 'esp-1', sistemaFiltro: 'CIE10', sistema: 'CIE10',
    codigo: 'Z00', variante: '', estado: 'DEFINITIVO', firma: 'FIRMADA' };
  expect(reportesApi.getAnaliticaDiagnosticos).toHaveBeenLastCalledWith(filtros, expect.any(AbortSignal));
  await screen.findByRole('heading', { name: 'Pacientes diagnosticados' });
  fireEvent.click(screen.getByRole('tab', { name: 'Demografía' }));
  await screen.findByRole('heading', { name: 'Pacientes por grupo etario' });
  expect(screen.getByText('Femenino', { selector: 'span' })).toBeInTheDocument();
  expect(reportesApi.getDemografiaDiagnosticos).toHaveBeenLastCalledWith(filtros, expect.any(AbortSignal));
  expect(within(screen.getByRole('group', { name: 'Sistema de la demografía' })).getByRole('button', { name: 'DSM-5' })).toBeDisabled();
  expect(screen.getByLabelText('Especialidad')).toHaveValue('Neurología');
  expect(reportesApi.getAnaliticaDiagnosticos).toHaveBeenCalledTimes(3);
  fireEvent.change(screen.getByLabelText('Cruce demográfico'), { target: { value: 'genero' } });
  fireEvent.click(screen.getByText('Exportar', { exact: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Exportar a CSV' }));
  await waitFor(() => expect(reportesApi.exportarAnalitica).toHaveBeenCalledWith(filtros, 'csv', 'demografia', '', 'genero'));
  fireEvent.click(screen.getByRole('button', { name: /^Restablecer$/ }));
  expect(reportesApi.getAnaliticaDiagnosticos).toHaveBeenLastCalledWith(rango, expect.any(AbortSignal));
});

it('pagina registros en el servidor sin recalcular indicadores', async () => {
  const items = [{ id: 'r1', fecha: '2026-11-30T13:00:00Z', paciente: 'Paciente ficticio', identificacion: 'FIC1',
    sistema: 'CIE10', codigo: 'Z00', variante: '', descripcion: 'Examen general', especialidad: 'Neurología', especialista: 'Prueba',
    estado: 'DEFINITIVO', firmada: true }];
  jest.mocked(reportesApi.getRegistrosAnalitica).mockResolvedValueOnce({ page: 1, limit: 10, total: 11, items })
    .mockResolvedValueOnce({ page: 2, limit: 10, total: 11, items: [{ ...items[0], id: 'r2', paciente: 'Segundo paciente' }] });
  render(<PacientesPorDiagnosticoTab />);
  await screen.findByRole('heading', { name: 'Pacientes diagnosticados' });
  fireEvent.click(screen.getByRole('tab', { name: 'Registros' }));
  await screen.findByText('Paciente ficticio');
  fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
  await screen.findByText('Segundo paciente');
  expect(reportesApi.getAnaliticaDiagnosticos).toHaveBeenCalledTimes(1);
  expect(reportesApi.getRegistrosAnalitica).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, limit: 10 }), expect.any(AbortSignal));
});
