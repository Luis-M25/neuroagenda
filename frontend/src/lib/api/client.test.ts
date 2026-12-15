import { apiClient, setTokens, clearTokens, ApiError, refreshSession } from './client';
import { getSession } from '../session';

global.fetch = jest.fn();
const fetchMock = global.fetch as jest.Mock;

beforeEach(() => {
  fetchMock.mockReset();
  localStorage.clear();
  clearTokens();
});

afterEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
});

function okResponse(data: unknown) {
  return {
    ok: true,
    status: 200,
    json: async () => data,
    text: async () => JSON.stringify(data),
  };
}

function errorResponse(status: number, body = '{}', headers: Record<string, string> = {}) {
  return {
    ok: false,
    status,
    json: async () => JSON.parse(body),
    text: async () => body,
    headers: { get: (name: string) => headers[name] ?? null },
  };
}

describe('apiClient', () => {
  const refreshedSession = {
    accessToken: 'new-token',
    user: { id: '1', email: 'test@example.com', rol: 'ADMISION' },
  };

  it('retorna el JSON parseado cuando la respuesta es 200', async () => {
    fetchMock.mockResolvedValue(okResponse({ mensaje: 'ok' }));

    const result = await apiClient('/ruta');
    expect(result).toEqual({ mensaje: 'ok' });
  });

  it('ante 401, dos llamadas concurrentes disparan UNA SOLA llamada de refresh', async () => {
    const callCounts: Record<string, number> = {};
    let refreshCalls = 0;

    fetchMock.mockImplementation((url: string) => {
      if (url.includes('/auth/refresh')) {
        refreshCalls++;
        return Promise.resolve(okResponse(refreshedSession));
      }

      callCounts[url] = (callCounts[url] || 0) + 1;
      if (callCounts[url] === 1) {
        return Promise.resolve(errorResponse(401));
      }
      return Promise.resolve(okResponse({ ok: true }));
    });

    setTokens('old-token');

    await Promise.all([
      apiClient('/ruta-a'),
      apiClient('/ruta-b'),
    ]);

    expect(refreshCalls).toBe(1);
  });

  it('reutiliza el token nuevo si el 401 de otra solicitud llega después del refresh', async () => {
    let finishRequest!: (response: ReturnType<typeof errorResponse>) => void;
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => { finishRequest = resolve; }))
      .mockResolvedValueOnce(errorResponse(401))
      .mockResolvedValueOnce(okResponse(refreshedSession))
      .mockResolvedValue(okResponse({ ok: true }));
    setTokens('old-token');

    const delayed = apiClient('/lenta');
    await apiClient('/rapida');
    finishRequest(errorResponse(401));
    await delayed;

    expect(fetchMock.mock.calls.filter(([url]) => url.endsWith('/auth/refresh'))).toHaveLength(1);
    expect(fetchMock.mock.lastCall?.[1].headers.Authorization).toBe('Bearer new-token');
  });

  it('restaura la sesión desde la cookie sin escribir credenciales en localStorage', async () => {
    fetchMock.mockResolvedValueOnce(okResponse(refreshedSession));

    await expect(refreshSession()).resolves.toBe(true);
    expect(getSession()).toEqual(refreshedSession);
    expect(localStorage.getItem('accessToken')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/auth\/refresh$/),
      expect.objectContaining({ method: 'POST', credentials: 'include' }));
  });

  it('ignora un refresh que termina después de que se limpia la sesión', async () => {
    let finishRefresh!: (response: ReturnType<typeof okResponse>) => void;
    fetchMock.mockImplementationOnce(() => new Promise((resolve) => { finishRefresh = resolve; }));

    const refresh = refreshSession();
    await Promise.resolve();
    clearTokens();
    finishRefresh(okResponse(refreshedSession));

    await expect(refresh).resolves.toBe(false);
    expect(getSession()).toEqual({ accessToken: null, user: null });
  });

  it('ante 401 en /auth/login no intenta refresh y lanza ApiError con el mensaje del servidor', async () => {
    fetchMock.mockResolvedValue(
      errorResponse(401, JSON.stringify({ statusCode: 401, message: 'Credenciales invalidas' })),
    );

    await expect(
      apiClient('/auth/login', { method: 'POST', body: JSON.stringify({}) }),
    ).rejects.toMatchObject({
      message: 'Credenciales invalidas',
      data: { statusCode: 401 },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('ante 429 adjunta el Retry-After de la cabecera si el cuerpo no lo trae', async () => {
    fetchMock.mockResolvedValue(
      errorResponse(
        429,
        JSON.stringify({ statusCode: 429, message: 'ThrottlerException: Too Many Requests' }),
        { 'Retry-After': '60' },
      ),
    );

    await expect(
      apiClient('/auth/login', { method: 'POST', body: JSON.stringify({}) }),
    ).rejects.toMatchObject({
      data: { statusCode: 429, retryAfterSegundos: 60 },
    });
  });

  it('conserva retryAfterSegundos del cuerpo por encima de la cabecera', async () => {
    fetchMock.mockResolvedValue(
      errorResponse(
        429,
        JSON.stringify({ statusCode: 429, motivo: 'cuenta', retryAfterSegundos: 900 }),
        { 'Retry-After': '60' },
      ),
    );

    await expect(
      apiClient('/auth/login', { method: 'POST', body: JSON.stringify({}) }),
    ).rejects.toMatchObject({
      data: { statusCode: 429, motivo: 'cuenta', retryAfterSegundos: 900 },
    });
  });

  it('ante 500, reintenta hasta agotar los reintentos y lanza ApiError', async () => {
    fetchMock.mockResolvedValue(errorResponse(500));

    await expect(apiClient('/ruta-500')).rejects.toThrow(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('does not retry POST on 500', async () => {
    fetchMock.mockResolvedValue(errorResponse(500));

    await expect(
      apiClient('/ruta-post', { method: 'POST' }),
    ).rejects.toThrow(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
