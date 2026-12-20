import {
  leerBloqueo, limpiarBloqueos, normalizarEmail, registrarBloqueo,
} from './login-lockout';

const CLAVE = 'neuroagenda.login.bloqueos';
const T0 = new Date('2026-12-14T12:00:00Z').getTime();

describe('login-lockout', () => {
  beforeEach(() => {
    localStorage.clear();
    jest.useFakeTimers();
    jest.setSystemTime(T0);
  });

  afterEach(() => {
    jest.useRealTimers();
    localStorage.clear();
  });

  it('normaliza el email para agrupar la misma cuenta', () => {
    expect(normalizarEmail('  Paciente@Example.COM ')).toBe('paciente@example.com');
  });

  it('guarda por separado el bloqueo por IP y el de cada cuenta', () => {
    registrarBloqueo('a@example.com', { motivo: 'ip', fin: T0 + 60_000 });
    registrarBloqueo('a@example.com', { motivo: 'cuenta', fin: T0 + 180_000 });

    expect(leerBloqueo('a@example.com')).toEqual({ motivo: 'cuenta', fin: T0 + 180_000 });
    expect(leerBloqueo('b@example.com')).toEqual({ motivo: 'ip', fin: T0 + 60_000 });
  });

  it('no descarta el bloqueo de cuenta cuando vence el de IP', () => {
    registrarBloqueo('a@example.com', { motivo: 'ip', fin: T0 + 60_000 });
    registrarBloqueo('a@example.com', { motivo: 'cuenta', fin: T0 + 180_000 });

    jest.setSystemTime(T0 + 61_000);

    expect(leerBloqueo('a@example.com')).toEqual({ motivo: 'cuenta', fin: T0 + 180_000 });
    expect(leerBloqueo('b@example.com')).toBeNull();
  });

  it('no acorta un bloqueo existente con uno nuevo más corto', () => {
    registrarBloqueo('a@example.com', { motivo: 'cuenta', fin: T0 + 180_000 });
    registrarBloqueo('a@example.com', { motivo: 'cuenta', fin: T0 + 1_000 });

    expect(leerBloqueo('a@example.com')).toEqual({ motivo: 'cuenta', fin: T0 + 180_000 });
  });

  it('ignora registros vencidos y almacenamiento corrupto', () => {
    registrarBloqueo('a@example.com', { motivo: 'cuenta', fin: T0 - 1 });
    expect(leerBloqueo('a@example.com')).toBeNull();

    localStorage.setItem(CLAVE, '{no-es-json');
    expect(leerBloqueo('a@example.com')).toBeNull();
  });

  it('limpia todos los bloqueos al iniciar sesión', () => {
    registrarBloqueo('a@example.com', { motivo: 'ip', fin: T0 + 60_000 });
    registrarBloqueo('b@example.com', { motivo: 'cuenta', fin: T0 + 180_000 });

    limpiarBloqueos();

    expect(leerBloqueo('a@example.com')).toBeNull();
    expect(leerBloqueo('b@example.com')).toBeNull();
  });
});
