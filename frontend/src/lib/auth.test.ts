import { isAuthenticated, setUser, getUser, hasPermission, hasRole, logout } from './auth';
import { clearTokens, setTokens } from './api/client';

beforeEach(() => {
  clearTokens();
});

afterEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
});

describe('auth helpers', () => {
  it('isAuthenticated retorna false sin token y true con token', () => {
    expect(isAuthenticated()).toBe(false);
    localStorage.setItem('accessToken', 'legacy-token');
    expect(isAuthenticated()).toBe(false);
    setTokens('some-token');
    expect(isAuthenticated()).toBe(true);
    expect(localStorage.getItem('accessToken')).toBeNull();
  });

  it('setUser/getUser hacen round-trip del usuario', () => {
    const user = { id: '1', email: 'test@test.com', rol: 'ADMISION' };
    setUser(user as any);
    expect(getUser()).toEqual(user);
    expect(localStorage.getItem('user')).toBeNull();
  });

  it('hasPermission retorna true solo si el permiso esta en el usuario', () => {
    const user = {
      id: '1',
      email: 'test@test.com',
      rol: 'ENFERMERO',
      permisos: ['ver_citas'],
      administracion: { permisos: { ver_citas: true, editar_citas: true } },
    };
    setUser(user as any);
    expect(hasPermission('ver_citas')).toBe(true);
    expect(hasPermission('editar_citas')).toBe(false);
  });

  it('hasRole retorna true si el rol principal o algun rol adicional coincide', () => {
    const user = {
      id: '1',
      email: 'test@test.com',
      rol: 'ADMISION',
      roles: ['AUDITOR'],
    };
    setUser(user as any);
    expect(hasRole('ADMISION')).toBe(true);
    expect(hasRole('AUDITOR')).toBe(true);
    expect(hasRole('ENFERMERO')).toBe(false);
  });

  it('logout limpia el estado de autenticacion', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({}),
      text: async () => '{}',
    });

    setTokens('some-token');
    setUser({ id: '1', email: 'test@test.com' });
    localStorage.setItem('accessToken', 'legacy-token');
    localStorage.setItem('user', JSON.stringify({ id: '1', email: 'test@test.com' }));

    await logout();

    expect(isAuthenticated()).toBe(false);
    expect(getUser()).toBeNull();
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });
});
