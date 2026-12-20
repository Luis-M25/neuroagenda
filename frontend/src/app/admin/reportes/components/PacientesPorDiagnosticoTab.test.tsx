import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { reportesApi } from '@/lib/api/reportes.api';
import type { AnaliticaDiagnosticos } from '@/types/diagnosticos-analitica';
import { PacientesPorDiagnosticoTab } from './PacientesPorDiagnosticoTab';

jest.mock('@/lib/api/reportes.api', () => ({
  reportesApi: {
    getAnaliticaDiagnosticos: jest.fn(), getFiltrosAnalitica: jest.fn(),
    getRegistrosAnalitica: jest.fn(), exportarAnalitica: jest.fn(),
  },
}));

const cie = { id: JSON.stringify(['CIE10', 'Z00', '']), codigo: 'Z00', sistema: 'CIE10', variante: '', nombre: 'Examen general',
  pacientes: 2, registros: 3, confirmados: 2, presuntivos: 1 } as const;
const dsm = { ...cie, id: JSON.stringify(['DSM5', 'F41', '']), codigo: 'F41', sistema: 'DSM5', nombre: 'Otro diagnóstico',
  pacientes: 1, registros: 1, confirmados: 0 } as const;
const datos: AnaliticaDiagnosticos = {
  generadoEn: '2026-12-01T03:30:00Z', basePacientes: 3, total: { pacientes: 3, registros: 4, confirmados: 2, presuntivos: 2 },
  diagnosticos: [cie, dsm], opciones: [cie, dsm],
  sistemas: [{ nombre: 'CIE10', pacientes: 2, registros: 3 }, { nombre: 'DSM5', pacientes: 1, registros: 1 }],
  estados: [{ nombre: 'DEFINITIVO', pacientes: 2, registros: 2 }, { nombre: 'PRESUNTIVO', pacientes: 2, registros: 2 }],
  especialidades: [{ nombre: 'Neurología', pacientes: 3, registros: 4 }],
  especialistas: [], firmas: [], categorias: [], agrupacion: 'dia',
  tendencia: [{ desde: '2026-11-30', hasta: '2026-11-30', cie10: 3, dsm5: 1 }],
  demografia: {
    porEdad: [{ nombre: '30-59', pacientes: 3, registros: 4 }], porGenero: [{ nombre: 'FEMENINO', pacientes: 3, registros: 4 }],
    edadPromedio: 30, cruceEdad: [], cruceGenero: [],
  },
};
const opciones = {
  especialidades: ['Neurología', 'Laboratorio'],
  especialistas: [
    { id: 'esp-1', nombre: 'Especialista A', especialidad: 'Neurología' },
    { id: 'esp-2', nombre: 'Especialista B', especialidad: 'Laboratorio' },
  ], generos: ['FEMENINO'],
};
const registro = { id: 'r1', fecha: '2026-11-30T13:00:00Z', paciente: 'Paciente ficticio', identificacion: 'FIC1',
  sistema: 'CIE10', codigo: 'Z00', variante: '', descripcion: 'Examen general', especialidad: 'Neurología', especialista: 'Prueba',
  estado: 'DEFINITIVO', firmada: true };
const rango = { fechaInicio: '2026-11-01', fechaFin: '2026-11-30' };
const soloZ00 = JSON.stringify([['CIE10', 'Z00', '']]);

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-12-01T03:30:00Z'));
  jest.mocked(reportesApi.getAnaliticaDiagnosticos).mockResolvedValue(datos);
  jest.mocked(reportesApi.getFiltrosAnalitica).mockResolvedValue(opciones);
  jest.mocked(reportesApi.getRegistrosAnalitica).mockResolvedValue({ page: 1, limit: 10, total: 1, items: [registro] });
  jest.mocked(reportesApi.exportarAnalitica).mockResolvedValue({ filename: 'reporte.csv', headers: {} as Headers });
});

afterEach(() => {
  jest.clearAllMocks();
  jest.useRealTimers();
});

it('aplica al instante el sistema y conserva los cambios pendientes del formulario', async () => {
  render(<PacientesPorDiagnosticoTab />);
  expect(screen.getByLabelText('Desde')).toHaveValue(rango.fechaInicio);
  await screen.findByRole('heading', { name: 'Pacientes diagnosticados' });
  expect(reportesApi.getAnaliticaDiagnosticos).toHaveBeenCalledWith(rango, expect.any(AbortSignal));
  expect(screen.getByRole('img', { name: 'Sistema: CIE-10 3, DSM-5 1' })).toBeInTheDocument();
  await screen.findByRole('option', { name: 'Neurología' });
  fireEvent.change(screen.getByLabelText('Especialidad'), { target: { value: 'Neurología' } });
  expect(within(screen.getByLabelText('Especialista')).queryByText('Especialista B')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Especialista'), { target: { value: 'esp-1' } });
  fireEvent.click(within(screen.getByRole('group', { name: 'Sistema diagnóstico' })).getByRole('button', { name: 'CIE-10' }));
  expect(reportesApi.getAnaliticaDiagnosticos).toHaveBeenLastCalledWith({ ...rango, sistemaFiltro: 'CIE10' }, expect.any(AbortSignal));
  expect(screen.getByLabelText('Especialista')).toHaveValue('esp-1');
  fireEvent.click(screen.getByRole('button', { name: 'Filtros avanzados' }));
  fireEvent.change(screen.getByLabelText('Estado del diagnóstico'), { target: { value: 'DEFINITIVO' } });
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar filtros' }));
  expect(reportesApi.getAnaliticaDiagnosticos).toHaveBeenLastCalledWith(
    { ...rango, especialidad: 'Neurología', especialistaId: 'esp-1', sistemaFiltro: 'CIE10', estado: 'DEFINITIVO', diagnosticos: undefined },
    expect.any(AbortSignal));
  fireEvent.click(screen.getByRole('button', { name: /^Restablecer$/ }));
  expect(reportesApi.getAnaliticaDiagnosticos).toHaveBeenLastCalledWith(rango, expect.any(AbortSignal));
});

it('los diagnósticos marcados en el panel lateral filtran Resumen, Demografía, Registros y la exportación', async () => {
  render(<PacientesPorDiagnosticoTab />);
  await screen.findByRole('heading', { name: 'Pacientes diagnosticados' });
  const panel = screen.getByRole('complementary', { name: 'Diagnósticos del reporte' });
  expect(within(panel).queryByText('Examen general', { selector: 'p' })).not.toBeInTheDocument();
  fireEvent.click(within(panel).getAllByRole('button', { name: 'Ver descripción' })[0]);
  expect(within(panel).getByText('Examen general', { selector: 'p' })).toBeInTheDocument();
  fireEvent.click(within(panel).getByRole('checkbox', { name: 'CIE-10 Z00 · Examen general' }));
  expect(reportesApi.getAnaliticaDiagnosticos).toHaveBeenCalledTimes(1);
  act(() => { jest.advanceTimersByTime(350); });
  const conSeleccion = { ...rango, diagnosticos: soloZ00 };
  expect(reportesApi.getAnaliticaDiagnosticos).toHaveBeenLastCalledWith(conSeleccion, expect.any(AbortSignal));
  expect(await screen.findByRole('button', { name: 'Quitar filtro: 1 diagnóstico elegido' })).toBeInTheDocument();
  await screen.findByRole('heading', { name: 'Pacientes diagnosticados' });

  fireEvent.click(screen.getByRole('tab', { name: 'Demografía' }));
  expect(screen.getByRole('heading', { name: 'Pacientes por grupo etario' })).toBeInTheDocument();
  expect(screen.getByText('Femenino', { selector: 'span' })).toBeInTheDocument();
  // Los tres géneros de la ficha aparecen siempre, aunque no tengan pacientes.
  expect(screen.getByText('Otro', { selector: 'span' })).toBeInTheDocument();
  expect(screen.getByText('Masculino', { selector: 'span' })).toBeInTheDocument();
  expect(within(panel).getByRole('checkbox', { name: 'CIE-10 Z00 · Examen general' })).toBeChecked();
  fireEvent.click(screen.getByText('Exportar', { exact: true }));
  fireEvent.click(screen.getByRole('button', { name: 'Exportar a CSV' }));
  await waitFor(() => expect(reportesApi.exportarAnalitica).toHaveBeenCalledWith(conSeleccion, 'csv', 'demografia', '', 'edad'));

  fireEvent.click(screen.getByRole('tab', { name: 'Registros' }));
  await screen.findByText('Paciente ficticio');
  expect(reportesApi.getRegistrosAnalitica).toHaveBeenLastCalledWith({ ...conSeleccion, page: 1, limit: 10 }, expect.any(AbortSignal));
  // Cambiar de pestaña no repite la consulta del resumen: las tres vistas comparten los mismos datos.
  expect(reportesApi.getAnaliticaDiagnosticos).toHaveBeenCalledTimes(2);

  fireEvent.click(within(panel).getByRole('button', { name: 'Quitar selección e incluir todos' }));
  act(() => { jest.advanceTimersByTime(350); });
  expect(reportesApi.getAnaliticaDiagnosticos).toHaveBeenLastCalledWith({ ...rango, diagnosticos: undefined }, expect.any(AbortSignal));
});

it('pagina registros en el servidor sin recalcular indicadores', async () => {
  jest.mocked(reportesApi.getRegistrosAnalitica).mockResolvedValueOnce({ page: 1, limit: 10, total: 11, items: [registro] })
    .mockResolvedValueOnce({ page: 2, limit: 10, total: 11, items: [{ ...registro, id: 'r2', paciente: 'Segundo paciente' }] });
  render(<PacientesPorDiagnosticoTab />);
  await screen.findByRole('heading', { name: 'Pacientes diagnosticados' });
  fireEvent.click(screen.getByRole('tab', { name: 'Registros' }));
  await screen.findByText('Paciente ficticio');
  fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
  await screen.findByText('Segundo paciente');
  expect(reportesApi.getAnaliticaDiagnosticos).toHaveBeenCalledTimes(1);
  expect(reportesApi.getRegistrosAnalitica).toHaveBeenLastCalledWith(expect.objectContaining({ page: 2, limit: 10 }), expect.any(AbortSignal));
});
