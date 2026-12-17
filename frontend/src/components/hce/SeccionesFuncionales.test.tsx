import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import DiscusionDiagnosticaForm from './DiscusionDiagnosticaForm';
import { OcupacionEscolaridadForm } from './OcupacionEscolaridadForm';
import { ActividadFuncionalUnificadaForm } from './ActividadFuncionalUnificadaForm';
import { actividadUnificadaApi, historialOcupacionalApi } from '@/lib/api/modulos-funcionales.api';

jest.mock('@/lib/api/modulos-funcionales.api', () => ({
  historialOcupacionalApi: { consultar: jest.fn(), guardar: jest.fn() },
  actividadUnificadaApi: { consultar: jest.fn(), guardar: jest.fn() },
}));
jest.mock('@/lib/api-client', () => ({ hceApi: { getFormsConfig: jest.fn() } }));
jest.mock('@/lib/api/client', () => ({ apiClient: jest.fn().mockResolvedValue(null) }));

const base = { grupo: 'ADULTO' as const, version: 1, updatedAt: null };

describe('secciones funcionales y diagnóstico', () => {
  it('muestra cada dato ocupacional una sola vez sin perder lo registrado', async () => {
    jest.mocked(historialOcupacionalApi.consultar).mockResolvedValue({
      ...base,
      datos: {},
      historial: [{ version: 1, fecha: null, datos: {
        historialOcupacional: 'Trabajó en comercio', ocupacionTexto: 'Docente', ocupacionEtiquetas: ['Docente'],
        nivelAcademico: 'Superior', escolaridadEtiquetas: ['Superior'], escolaridadTexto: 'Licenciatura',
      } }],
    });
    render(<OcupacionEscolaridadForm pacienteId="p1" />);

    expect(await screen.findByText('Superior · Licenciatura')).toBeInTheDocument();
    expect(screen.getByText('Docente')).toBeInTheDocument();
    expect(screen.getByText('Trabajó en comercio')).toBeInTheDocument();
    expect(screen.queryByText(/Etiquetas de/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Agregar registro' }));
    expect(screen.getByRole('textbox', { name: 'Trayectoria' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Escolaridad' })).toBeInTheDocument();
    // «Superior» ya es un nivel: no vuelve a ofrecerse como etiqueta.
    expect(screen.queryByRole('button', { name: 'Superior' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Primaria incompleta' })).toBeInTheDocument();
  });

  it('no repite el título de la sección en el campo de actividad', async () => {
    jest.mocked(actividadUnificadaApi.consultar).mockResolvedValue({ ...base, datos: { texto: 'Camina sin apoyo' } });
    render(<ActividadFuncionalUnificadaForm pacienteId="p1" />);

    expect(await screen.findByRole('textbox', { name: 'Actividades diarias, autonomía y participación' })).toHaveValue('Camina sin apoyo');
    expect(screen.queryByText('Adulto')).not.toBeInTheDocument();
  });

  it('distingue el diagnóstico privado de la discusión compartida', async () => {
    render(<DiscusionDiagnosticaForm consultaId="c1" editable />);

    expect(screen.getByRole('textbox', { name: /Diagnóstico clínico · Privado/ })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /Discusión diagnóstica · Compartida/ })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar diagnóstico y discusión' })).toBeEnabled());
  });
});
