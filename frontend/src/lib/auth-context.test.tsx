import { act, render, screen, waitFor } from '@testing-library/react';
import { DashboardLayout } from '@/components/layout/dashboard-layout';
import { apiClient, clearTokens } from './api/client';
import { AuthProvider } from './auth-context';

const mockReplace = jest.fn();
const mockRouter = { replace: mockReplace };
jest.mock('next/navigation', () => ({ useRouter: () => mockRouter }));
jest.mock('@/components/layout/sidebar', () => ({ Sidebar: () => null }));
jest.mock('@/components/layout/notification-bell', () => ({ NotificationBell: () => null }));

const originalFetch = global.fetch;

beforeEach(() => {
  clearTokens();
  mockReplace.mockClear();
});
afterEach(() => { global.fetch = originalFetch; });

function renderProtectedPage() {
  render(
    <AuthProvider>
      <DashboardLayout allowedRoles={['ESPECIALISTA']}>
        Contenido clínico
      </DashboardLayout>
    </AuthProvider>,
  );
}

function restoredSession(rol: string) {
  return {
    ok: true,
    json: async () => ({ accessToken: 'token', user: { id: '1', email: 'test@example.com', rol } }),
  };
}

it('espera la restauración antes de montar contenido protegido', async () => {
  let finish!: (response: ReturnType<typeof restoredSession>) => void;
  global.fetch = jest.fn().mockImplementation(
    () => new Promise<ReturnType<typeof restoredSession>>((resolve) => { finish = resolve; }),
  );
  renderProtectedPage();

  expect(screen.queryByText('Contenido clínico')).toBeNull();
  expect(mockReplace).not.toHaveBeenCalled();
  await act(async () => {
    await Promise.resolve();
    finish(restoredSession('ESPECIALISTA'));
  });

  expect(screen.getByText('Contenido clínico')).toBeInTheDocument();
});

it.each([
  ['sin sesión', { ok: false, status: 401 }, '/login'],
  ['con un rol distinto', restoredSession('ENFERMERO'), '/'],
])('redirige %s sin montar contenido protegido', async (_, response, destination) => {
  global.fetch = jest.fn().mockResolvedValue(response);
  renderProtectedPage();

  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(destination));
  expect(screen.queryByText('Contenido clínico')).toBeNull();
});

it('redirige a login si falla la red durante la restauración inicial', async () => {
  global.fetch = jest.fn().mockRejectedValue(new TypeError('Failed to fetch'));
  renderProtectedPage();

  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/login'));
  expect(screen.queryByText('Contenido clínico')).toBeNull();
});

it('desmonta el panel cuando vence la sesión y el refresh devuelve 401', async () => {
  global.fetch = jest.fn()
    .mockResolvedValueOnce(restoredSession('ESPECIALISTA'))
    .mockResolvedValueOnce({ status: 401 })
    .mockResolvedValueOnce({ ok: false, status: 401 });
  renderProtectedPage();
  expect(await screen.findByText('Contenido clínico')).toBeInTheDocument();

  await act(async () => {
    await expect(apiClient('/citas')).rejects.toThrow('La sesión ha caducado.');
  });

  expect(screen.queryByText('Contenido clínico')).toBeNull();
  expect(mockReplace).toHaveBeenCalledWith('/login');
});
