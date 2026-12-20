import { HttpException, HttpStatus, Logger } from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter';

function contexto() {
  const json = jest.fn();
  const setHeader = jest.fn();
  const status = jest.fn(() => ({ json }));
  const response = { status, setHeader };
  const request = { method: 'POST', path: '/api/v1/auth/login', route: { path: '/login' } };
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
      getRequest: () => request,
    }),
  };
  return { host: host as any, status, json, setHeader };
}

describe('AllExceptionsFilter', () => {
  let filter: AllExceptionsFilter;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    filter = new AllExceptionsFilter();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reenvía los campos del bloqueo y la cabecera Retry-After', () => {
    const { host, status, json, setHeader } = contexto();
    const bloqueadoHasta = '2026-12-14T12:03:00.000Z';

    filter.catch(
      new HttpException(
        {
          message: 'Demasiados intentos fallidos.',
          motivo: 'cuenta',
          retryAfterSegundos: 180,
          bloqueadoHasta,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      ),
      host,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.TOO_MANY_REQUESTS);
    expect(setHeader).toHaveBeenCalledWith('Retry-After', '180');
    expect(json).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 429,
      motivo: 'cuenta',
      retryAfterSegundos: 180,
      bloqueadoHasta,
    }));
  });

  it('reenvía los intentos restantes de un 401 de credenciales', () => {
    const { host, status, json, setHeader } = contexto();

    filter.catch(
      new HttpException(
        { message: 'Credenciales inválidas', intentosRestantes: 3 },
        HttpStatus.UNAUTHORIZED,
      ),
      host,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
    expect(json).toHaveBeenCalledWith(expect.objectContaining({ intentosRestantes: 3 }));
    expect(setHeader).not.toHaveBeenCalled();
  });

  it('reenvía la marca y las citas pendientes de un bloqueo de especialistas', () => {
    const { host, status, json } = contexto();
    const citas = [{ id: 'cita-1', horaInicio: '10:00' }];

    filter.catch(
      new HttpException({ message: 'Hay 1 cita pendiente', codigo: 'CITAS_PENDIENTES', citas }, HttpStatus.BAD_REQUEST),
      host,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(json).toHaveBeenCalledWith(expect.objectContaining({
      codigo: 'CITAS_PENDIENTES',
      citas,
    }));
  });

  it('no reenvía la marca ni listas cuando el error no es de citas pendientes', () => {
    const { host, json } = contexto();

    filter.catch(
      new HttpException({ message: 'Otro error', codigo: 'OTRO', citas: [{ id: 'x' }] }, HttpStatus.BAD_REQUEST),
      host,
    );

    const cuerpo = json.mock.calls[0][0];
    expect(cuerpo.codigo).toBeUndefined();
    expect(cuerpo.citas).toBeUndefined();
  });

  it('no inventa Retry-After cuando el 429 no trae segundos', () => {
    const { host, json, setHeader } = contexto();

    filter.catch(new HttpException('ThrottlerException: Too Many Requests', 429), host);

    expect(json).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 429 }));
    expect(setHeader).not.toHaveBeenCalled();
  });
});
