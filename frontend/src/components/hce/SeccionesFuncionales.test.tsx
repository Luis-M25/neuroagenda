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
    render(<OcupacionEscolaridadForm pacienteId="p1" titulo="Historial ocupacional" />);

    // Visualización: lo publicado; lo que antes era etiqueta se une sin repetir el nivel.
    expect(await screen.findByText('Licenciatura')).toBeInTheDocument();
    expect(screen.getByText('Docente')).toBeInTheDocument();
    expect(screen.queryByText(/Etiquetas de/)).not.toBeInTheDocument();
    // Escritura: los campos de siempre, sin etiquetas que marcar.
    for (const campo of [/^1\. Historial ocupacional/, /^2\. Perfil ocupacional/, /^3\. Ocupación actual/, /^5\. Escolaridad y formación/]) {
      expect(screen.getByRole('textbox', { name: campo })).toBeInTheDocument();
    }
    expect(screen.getByRole('combobox', { name: '4. Nivel académico' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Primaria incompleta' })).not.toBeInTheDocument();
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
