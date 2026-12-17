import { fireEvent, render, screen } from '@testing-library/react';
import type { Consulta } from '@/types/historia-clinica';
import { hceApi } from '@/lib/api-client';
import { DetalleConsulta } from './DetalleConsulta';
import { DetalleConsultaPage } from './DetalleConsultaPage';
import { FichaPaciente } from './FichaPaciente';
import { HistorialConsultas } from './HistorialConsultas';

jest.mock('@/lib/api-client', () => ({
  hceApi: {
    getConsulta: jest.fn(),
    descargarDevolucionPdf: jest.fn(),
  },
}));

const mockGetConsulta = hceApi.getConsulta as jest.MockedFunction<typeof hceApi.getConsulta>;

const consultas = [
  {
    id: 'hce-antigua',
    createdAt: '2026-10-30T12:00:00.000Z',
    motivoConsulta: 'Valoración inicial de fisioterapia',
    enfermedadActual: 'Seguimiento de prueba',
    firmada: true,
    especialista: { nombres: 'Alex', apellidos: 'Prueba', especialidad: 'Fisioterapia' },
    diagnosticos: [{ id: 'dx-1', descripcion: 'Diagnóstico sintético' }],
    prescripciones: [{ id: 'rx-1', medicamento: 'Tratamiento de prueba', dosis: 'No aplica', frecuencia: 'Solo prueba' }],
    evoluciones: [],
    pedidos: [],
    signosVitales: [],
  },
  {
    id: 'hce-reciente',
    createdAt: '2026-11-10T12:00:00.000Z',
    motivoConsulta: 'Consulta sintética 103',
    firmada: false,
    especialista: { nombres: 'Alex', apellidos: 'Prueba', especialidad: 'Fisioterapia' },
    diagnosticos: [],
    prescripciones: [],
    evoluciones: [],
    pedidos: [],
    signosVitales: [],
  },
];

beforeEach(() => {
  mockGetConsulta.mockReset();
});

describe('HistorialConsultas', () => {
  it('muestra la más reciente primero y permite invertir el orden por fecha', () => {
    render(<HistorialConsultas consultas={consultas} especialistaId="esp-1" pacienteId="paciente-1" />);
    const obtenerTarjetas = () => screen.getAllByRole('link', { name: /Ver HCE completa/ });

    expect(obtenerTarjetas()[0].getAttribute('href')).toMatch(/\/consultas\/hce-reciente$/);
    expect(obtenerTarjetas()[0]).toHaveAccessibleName('Ver HCE completa: HCE 002');
    const filtros = screen.getByRole('button', { name: 'Filtros' });
    expect(filtros).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('combobox', { name: 'Ordenar por fecha' })).not.toBeInTheDocument();
    fireEvent.click(filtros);
    fireEvent.change(screen.getByRole('combobox', { name: 'Ordenar por fecha' }), { target: { value: 'asc' } });
    expect(obtenerTarjetas()[0].getAttribute('href')).toMatch(/\/consultas\/hce-antigua$/);
    expect(obtenerTarjetas()[0]).toHaveAccessibleName('Ver HCE completa: HCE 001');
  });

  it('empieza con la fecha y el motivo visibles y muestra el resumen al solicitarlo', () => {
    render(<HistorialConsultas consultas={[consultas[0]]} especialistaId="esp-1" pacienteId="paciente-1" />);
    const tarjeta = screen.getByRole('link', { name: /Ver HCE completa/ });

    expect(tarjeta.getAttribute('href')).toBe('/admin/hce/especialistas/esp-1/pacientes/paciente-1/consultas/hce-antigua');
    expect(screen.getByRole('heading', { name: 'Valoración inicial de fisioterapia' })).toBeVisible();
    expect(screen.getByText('30 oct. 2026')).toHaveAttribute('dateTime', '2026-10-30T12:00:00.000Z');
    expect(screen.queryByText('Diagnóstico sintético')).not.toBeInTheDocument();

    const resumen = screen.getByRole('button', { name: 'Ver resumen' });
    expect(resumen).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(resumen);
    expect(resumen).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Diagnóstico sintético')).toBeInTheDocument();
    expect(screen.getByText('Tratamiento de prueba · No aplica')).toBeInTheDocument();
    expect(screen.queryByText('Enfermedad actual')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Ocultar resumen' }));
    expect(screen.getByRole('button', { name: 'Ver resumen' })).toBe(resumen);
    expect(resumen).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Diagnóstico sintético')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('filtra las atenciones por búsqueda y estado', () => {
    render(<HistorialConsultas consultas={consultas} especialistaId="esp-1" pacienteId="paciente-1" />);

    fireEvent.change(screen.getByLabelText('Buscar en el historial'), { target: { value: 'Consulta sintética' } });
    expect(screen.getAllByRole('link', { name: /Ver HCE completa/ })).toHaveLength(1);

    fireEvent.change(screen.getByLabelText('Buscar en el historial'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Filtros' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Filtrar por estado' }), { target: { value: 'firmadas' } });
    expect(screen.getAllByRole('link', { name: /Ver HCE completa/ })).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Ver HCE completa/ }).getAttribute('href')).toMatch(/hce-antigua$/);
  });

  it('muestra el especialista de cada atención cuando se abre desde la ficha del paciente', () => {
    const segundaAtencion = {
      ...consultas[1],
      especialista: { nombres: 'Eva', apellidos: 'Prueba', especialidad: 'Neurología' },
    };
    render(<HistorialConsultas consultas={[consultas[0], segundaAtencion]} pacienteId="paciente-1" />);

    expect(screen.getByText('Fisioterapia · Alex Prueba')).toBeVisible();
    expect(screen.getByText('Neurología · Eva Prueba')).toBeVisible();
    fireEvent.change(screen.getByLabelText('Buscar en el historial'), { target: { value: 'Eva' } });
    expect(screen.getByRole('link', { name: /Ver HCE completa/ }))
      .toHaveAttribute('href', '/admin/pacientes/paciente-1/hce/hce-reciente');
  });

  it('oculta las secciones sin datos en la página de una HCE', () => {
    render(<DetalleConsulta consulta={consultas[1]} />);

    expect(screen.queryByRole('heading', { name: 'Diagnósticos' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Prescripciones' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Signos vitales' })).not.toBeInTheDocument();
  });

  it('mantiene la evolución SOAP visible aunque exista una nota independiente', () => {
    render(<DetalleConsulta consulta={{
      ...consultas[1],
      evoluciones: [{
        id: 'evolucion-1', createdAt: consultas[1].createdAt, nota: 'Nota de atención',
        subjetivo: 'Síntoma de prueba', objetivo: 'Hallazgo de prueba',
        analisis: 'Análisis de prueba', plan: 'Seguimiento de prueba',
      }],
    }} />);

    expect(screen.getByText('Nota de atención')).toBeVisible();
    expect(screen.getByText('Síntoma de prueba')).toBeVisible();
    expect(screen.getByText('Seguimiento de prueba')).toBeVisible();
  });
});

describe('FichaPaciente', () => {
  it('mantiene visibles la identificación, las alergias y los indicadores y muestra los demás datos a petición', () => {
    render(
      <FichaPaciente
        paciente={{
          nombres: 'PRUEBA Paciente',
          apellidos: 'LOTE 127',
          numeroIdentificacion: 'PRUEBA-PRUEBA-LOTE-20261215-P-127',
          fechaNacimiento: '1972-08-20T00:00:00.000Z',
          genero: 'FEMENINO',
          estadoCivil: 'SOLTERO',
          grupoSanguineo: 'NO_ESPECIFICADO',
          telefono: '0000000000',
          tipoSeguro: 'PRUEBA',
          direccion: 'Dato de prueba',
          alergias: 'Dato sintético de prueba',
        }}
        especialista={{ nombres: 'Heberth', apellidos: 'Alcivar', especialidad: 'Fisioterapia' }}
        consultas={consultas}
      />,
    );

    expect(screen.getByRole('heading', { name: 'Prueba Paciente Lote 127' })).toBeInTheDocument();
    expect(screen.getByText(/Dr\/a\. Heberth Alcivar/)).toBeInTheDocument();
    expect(screen.getByText(/ID PRUEBA-PRUEBA-LOTE-20261215-P-127/)).toBeVisible();
    expect(screen.getByRole('note')).toHaveTextContent('Alergias: Dato sintético de prueba');
    expect(screen.getByText('Atenciones', { exact: true })).toBeVisible();
    expect(screen.getByText('30 oct. 2026')).toBeVisible();
    expect(screen.getByText('10 nov. 2026')).toBeVisible();

    const datos = screen.getByRole('button', { name: 'Datos personales' });
    const nacimiento = screen.getByText('20/08/1972');
    expect(datos).toHaveAttribute('aria-expanded', 'false');
    expect(nacimiento).not.toBeVisible();
    fireEvent.click(datos);
    expect(datos).toHaveAttribute('aria-expanded', 'true');
    expect(nacimiento).toBeVisible();
    expect(screen.getByText('No especificado')).toBeVisible();
    expect(screen.getByText('Prueba', { exact: true })).toBeVisible();
    fireEvent.click(datos);
    expect(nacimiento).not.toBeVisible();
    expect(screen.getByRole('note')).toBeVisible();
  });
});

describe('DetalleConsultaPage', () => {
  it('abre el detalle en una página completa y ofrece volver al historial', async () => {
    const detalle = {
      ...consultas[0],
      paciente: {
        id: 'paciente-1',
        nombres: 'Paciente',
        apellidos: 'Prueba',
        numeroIdentificacion: 'PRUEBA-001',
      },
      especialista: {
        id: 'esp-1',
        ...consultas[0].especialista,
      },
    };
    mockGetConsulta.mockResolvedValue(detalle as unknown as Consulta);

    render(
      <DetalleConsultaPage
        especialistaId="esp-1"
        pacienteId="paciente-1"
        consultaId="hce-antigua"
      />,
    );

    expect(screen.getByRole('link', { name: /Volver al historial/ }).getAttribute('href'))
      .toBe('/admin/hce/especialistas/esp-1/pacientes/paciente-1');
    expect(await screen.findByRole('heading', { name: 'Detalle de la HCE' })).toBeInTheDocument();
    expect(screen.getByText('Enfermedad actual')).toBeInTheDocument();
    expect(mockGetConsulta).toHaveBeenCalledWith('hce-antigua', 'admin');
  });

  it('muestra un error recuperable cuando no se puede cargar la HCE', async () => {
    mockGetConsulta.mockRejectedValue(new Error('No se pudo cargar la HCE'));

    render(
      <DetalleConsultaPage
        especialistaId="esp-1"
        pacienteId="paciente-1"
        consultaId="hce-antigua"
      />,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cargar la HCE');
    expect(screen.getByRole('button', { name: /Reintentar/ })).toBeInTheDocument();
  });

  it('regresa a la pestaña HCE de la ficha y no muestra el detalle de otro paciente', async () => {
    mockGetConsulta.mockResolvedValue({
      ...consultas[0], paciente: { id: 'otro-paciente' },
    } as unknown as Consulta);
    render(<DetalleConsultaPage pacienteId="paciente-1" consultaId="hce-antigua" />);

    expect(screen.getByRole('link', { name: /Volver al historial/ }))
      .toHaveAttribute('href', '/admin/pacientes/paciente-1?tab=hce');
    expect(await screen.findByRole('alert')).toHaveTextContent('La HCE no pertenece al paciente indicado.');
    expect(screen.queryByText('Diagnóstico sintético')).not.toBeInTheDocument();
  });
});
