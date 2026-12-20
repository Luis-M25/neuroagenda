import { act, fireEvent, render, screen } from '@testing-library/react';
import { especialistasApi } from '@/lib/api/especialistas.api';
import { confirmar } from '@/components/ui/confirmar';
import BloquesGrupalesPage from './page';

jest.mock('@/lib/api/especialistas.api', () => ({
  especialistasApi: {
    getAll: jest.fn(), getAllBloqueos: jest.fn(), getEspecialidades: jest.fn(),
    createBloqueoGrupal: jest.fn(), updateBloqueoGrupal: jest.fn(), deleteBloqueoGrupal: jest.fn(),
  },
}));
jest.mock('@/lib/api-client', () => jest.requireMock('@/lib/api/especialistas.api'));
jest.mock('@/components/ui/confirmar', () => ({ confirmar: jest.fn(async () => true) }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));

// Misma forma que devuelve el backend: cada vínculo trae su especialista.
const bloqueo = {
  id: 'b1', nombre: 'Bloqueo 2099-01-12', descripcion: 'Congreso',
  fechaInicio: '2099-01-12T00:00:00.000Z', fechaFin: '2099-01-12T00:00:00.000Z',
  especialistas: [{ especialistaId: 'esp-1', especialista: { id: 'esp-1', nombres: 'Ana', apellidos: 'Ficticio' } }],
};

it('lista los bloqueos aunque fallen los especialistas y permite reactivarlos', async () => {
  jest.mocked(especialistasApi.getAllBloqueos).mockResolvedValueOnce([bloqueo] as never).mockResolvedValue([] as never);
  jest.mocked(especialistasApi.getAll).mockRejectedValue(new Error('Sin permiso'));
  jest.mocked(especialistasApi.getEspecialidades).mockResolvedValue([]);
  jest.mocked(especialistasApi.deleteBloqueoGrupal).mockResolvedValue(undefined);
  render(<BloquesGrupalesPage />);

  expect(await screen.findByRole('article', { name: 'Bloqueo 2099-01-12' })).toHaveTextContent('Ana');
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Reactivar' })); });

  expect(confirmar).toHaveBeenCalled();
  expect(especialistasApi.deleteBloqueoGrupal).toHaveBeenCalledWith('b1');
  expect(await screen.findByText('No hay bloqueos grupales')).toBeInTheDocument();
});
