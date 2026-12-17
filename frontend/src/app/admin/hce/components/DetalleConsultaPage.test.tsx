import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { hceApi } from '@/lib/api-client';
import { DetalleConsultaPage } from './DetalleConsultaPage';

jest.mock('@/lib/api-client', () => ({ hceApi: { getConsulta: jest.fn() } }));
jest.mock('./DetalleConsulta', () => ({ DetalleConsulta: () => null }));

const consulta = { id: 'c1', pacienteId: 'p1', createdAt: '2026-12-17T10:00:00Z', firmada: true };

describe('DetalleConsultaPage', () => {
  beforeEach(() => jest.mocked(hceApi.getConsulta).mockReset().mockResolvedValue(consulta as never));

  it('pide la consulta por la ruta propia cuando la abre el especialista', async () => {
    render(<DetalleConsultaPage pacienteId="p1" consultaId="c1" volverA="/especialista/hce/p1" />);

    expect(await screen.findByRole('heading', { name: 'Detalle de la HCE' })).toBeInTheDocument();
    expect(hceApi.getConsulta).toHaveBeenCalledWith('c1', 'propia');
    expect(screen.getByRole('link', { name: 'Volver al historial' })).toHaveAttribute('href', '/especialista/hce/p1');
  });

  it('mantiene la ruta de administración en el panel', async () => {
    render(<DetalleConsultaPage pacienteId="p1" consultaId="c1" />);

    expect(await screen.findByRole('heading', { name: 'Detalle de la HCE' })).toBeInTheDocument();
    expect(hceApi.getConsulta).toHaveBeenCalledWith('c1', 'admin');
  });
});
