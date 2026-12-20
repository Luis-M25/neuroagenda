import { formatearEspera, getLoginAlert, getLoginBloqueo } from './login-alert';

const AHORA = new Date('2026-12-14T12:00:00Z').getTime();

function error(data: Record<string, unknown>, message = 'Error'): unknown {
  return { data, message };
}

describe('getLoginAlert', () => {
  it('muestra los intentos restantes de un 401', () => {
    const alerta = getLoginAlert(error({ statusCode: 401, intentosRestantes: 3 }));

    expect(alerta.kind).toBe('credentials');
    expect(alerta.detail).toContain('Te quedan 3 intentos');
  });

  it('usa singular cuando queda un intento', () => {
    const alerta = getLoginAlert(error({ statusCode: 401, intentosRestantes: 1 }));

    expect(alerta.detail).toContain('Te queda 1 intento');
  });

  it('describe el bloqueo de cuenta con una cuenta atrás', () => {
    const alerta = getLoginAlert(error({ statusCode: 429, motivo: 'cuenta' }));

    expect(alerta.kind).toBe('throttled');
    expect(alerta.detail).toMatch(/cuenta atrás/i);
  });

  it('describe el límite por IP cuando el 429 no trae motivo', () => {
    const alerta = getLoginAlert(error({ statusCode: 429, message: 'ThrottlerException' }));

    expect(alerta.kind).toBe('throttled');
    expect(alerta.detail).toMatch(/conexión/i);
  });

  it('clasifica un fallo de red sin status', () => {
    const alerta = getLoginAlert(error({}, 'Failed to fetch'));

    expect(alerta.kind).toBe('network');
  });
});

describe('getLoginBloqueo', () => {
  it('calcula la hora final desde retryAfterSegundos para una cuenta', () => {
    expect(getLoginBloqueo(
      error({ statusCode: 429, motivo: 'cuenta', retryAfterSegundos: 180 }),
      AHORA,
    )).toEqual({ motivo: 'cuenta', fin: AHORA + 180_000 });
  });

  it('trata un 429 sin motivo como límite por IP', () => {
    expect(getLoginBloqueo(
      error({ statusCode: 429, retryAfterSegundos: 60 }),
      AHORA,
    )).toEqual({ motivo: 'ip', fin: AHORA + 60_000 });
  });

  it('no inventa un bloqueo cuando falta retryAfterSegundos', () => {
    expect(getLoginBloqueo(error({ statusCode: 429, motivo: 'cuenta' }), AHORA)).toBeNull();
  });

  it('ignora errores que no son 429', () => {
    expect(getLoginBloqueo(error({ statusCode: 401, retryAfterSegundos: 60 }), AHORA)).toBeNull();
  });
});

describe('formatearEspera', () => {
  it('presenta minutos y segundos con dos dígitos', () => {
    expect(formatearEspera(180)).toBe('3:00');
    expect(formatearEspera(61)).toBe('1:01');
    expect(formatearEspera(1)).toBe('0:01');
    expect(formatearEspera(0)).toBe('0:00');
  });

  it('redondea hacia arriba para no mostrar 0 mientras queda tiempo', () => {
    expect(formatearEspera(0.2)).toBe('0:01');
  });
});
