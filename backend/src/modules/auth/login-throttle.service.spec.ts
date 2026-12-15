import {
  LOGIN_BLOQUEO_MS,
  LOGIN_MAX_INTENTOS,
  LOGIN_VENTANA_MS,
  LoginThrottleService,
  ResultadoReserva,
} from './login-throttle.service';

type ReservaRechazada = Extract<ResultadoReserva, { permitida: false }>;

const EMAIL = 'Paciente@Example.com';
const IP = '203.0.113.10';
const T0 = new Date('2026-12-14T12:00:00Z').getTime();

function rechazadas(reservas: ResultadoReserva[]): ReservaRechazada[] {
  return reservas.filter((reserva): reserva is ReservaRechazada => !reserva.permitida);
}

describe('LoginThrottleService', () => {
  let service: LoginThrottleService;
  let clave: string;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(T0);
    service = new LoginThrottleService();
    clave = service.clave(EMAIL, IP);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('normaliza el email solo para la clave del bloqueo', () => {
    expect(service.clave('  Paciente@Example.COM ', IP)).toBe(`paciente@example.com|${IP}`);
  });

  it('devuelve los intentos restantes en los cuatro primeros fallos', () => {
    const restantes: number[] = [];

    for (let intento = 1; intento <= LOGIN_MAX_INTENTOS - 1; intento += 1) {
      expect(service.reservar(clave).permitida).toBe(true);
      const resultado = service.registrarFallo(clave);
      restantes.push(resultado.intentosRestantes);
      expect(resultado.retryAfterSegundos).toBeUndefined();
    }

    expect(restantes).toEqual([4, 3, 2, 1]);
  });

  it('bloquea 3 minutos al confirmar el quinto fallo', () => {
    for (let intento = 1; intento <= LOGIN_MAX_INTENTOS - 1; intento += 1) {
      service.reservar(clave);
      service.registrarFallo(clave);
    }

    service.reservar(clave);
    expect(service.registrarFallo(clave)).toEqual({
      intentosRestantes: 0,
      retryAfterSegundos: 180,
      bloqueadoHasta: new Date(T0 + LOGIN_BLOQUEO_MS).toISOString(),
    });

    expect(service.reservar(clave)).toMatchObject({
      permitida: false,
      retryAfterSegundos: 180,
      bloqueadoHasta: new Date(T0 + LOGIN_BLOQUEO_MS).toISOString(),
    });
  });

  it('rechaza con espera corta las reservas en vuelo sin crear bloqueo de 3 minutos', () => {
    const reservas = Array.from({ length: 10 }, () => service.reservar(clave));
    const permitidas = reservas.filter((reserva) => reserva.permitida);
    const cortas = rechazadas(reservas);

    expect(permitidas).toHaveLength(LOGIN_MAX_INTENTOS);
    expect(cortas).toHaveLength(5);
    expect(cortas.every((reserva) => reserva.retryAfterSegundos === 1)).toBe(true);
    expect(cortas.every((reserva) => reserva.bloqueadoHasta === undefined)).toBe(true);

    const fallos = permitidas.map(() => service.registrarFallo(clave));
    expect(fallos.filter((fallo) => fallo.retryAfterSegundos === undefined)).toHaveLength(4);
    expect(fallos.filter((fallo) => fallo.retryAfterSegundos === 180)).toHaveLength(1);

    expect(service.reservar(clave)).toMatchObject({ permitida: false, retryAfterSegundos: 180 });
  });

  it('libera una reserva que no llegó a confirmarse', () => {
    for (let intento = 1; intento <= LOGIN_MAX_INTENTOS; intento += 1) {
      service.reservar(clave);
    }
    expect(rechazadas([service.reservar(clave)])).toHaveLength(1);

    service.liberar(clave);

    const reservas = Array.from({ length: LOGIN_MAX_INTENTOS }, () => service.reservar(clave));
    expect(reservas.filter((reserva) => reserva.permitida)).toHaveLength(1);
    expect(rechazadas(reservas)).toHaveLength(LOGIN_MAX_INTENTOS - 1);
  });

  it('limpia el historial cuando el login acierta', () => {
    service.reservar(clave);
    service.registrarFallo(clave);
    service.registrarExito(clave);

    for (let intento = 1; intento <= LOGIN_MAX_INTENTOS; intento += 1) {
      expect(service.reservar(clave).permitida).toBe(true);
      service.registrarFallo(clave);
    }

    expect(service.reservar(clave)).toMatchObject({ permitida: false, retryAfterSegundos: 180 });
  });

  it('reinicia la ventana y el bloqueo al expirar', () => {
    for (let intento = 1; intento <= LOGIN_MAX_INTENTOS; intento += 1) {
      service.reservar(clave);
      service.registrarFallo(clave);
    }

    jest.setSystemTime(T0 + LOGIN_BLOQUEO_MS - 1000);
    expect(service.reservar(clave)).toMatchObject({ permitida: false, retryAfterSegundos: 1 });

    jest.setSystemTime(T0 + LOGIN_BLOQUEO_MS + 1);
    expect(service.reservar(clave).permitida).toBe(true);
    expect(service.registrarFallo(clave).intentosRestantes).toBe(4);
  });

  it('descarta fallos parciales cuando vence la ventana', () => {
    service.reservar(clave);
    service.registrarFallo(clave);

    jest.setSystemTime(T0 + LOGIN_VENTANA_MS + 1);

    expect(service.reservar(clave).permitida).toBe(true);
    expect(service.registrarFallo(clave).intentosRestantes).toBe(4);
  });

  it('conserva bloqueos activos al purgar entradas vencidas', () => {
    for (let i = 0; i < 4_997; i += 1) {
      const relleno = `relleno-${i}@example.com|10.0.0.1`;
      service.reservar(relleno);
      service.registrarFallo(relleno);
    }

    jest.setSystemTime(T0 + LOGIN_VENTANA_MS + 1);

    const activa = 'activa@example.com|10.0.0.2';
    for (let intento = 1; intento <= LOGIN_MAX_INTENTOS; intento += 1) {
      service.reservar(activa);
      service.registrarFallo(activa);
    }

    service.reservar('reciente@example.com|10.0.0.3');
    service.registrarFallo('reciente@example.com|10.0.0.3');
    service.reservar('extra-1@example.com|10.0.0.4');
    service.registrarFallo('extra-1@example.com|10.0.0.4');

    // Supera el tope de 5.000 entradas y dispara la purga.
    expect(service.reservar('extra-2@example.com|10.0.0.4').permitida).toBe(true);

    expect(service.reservar(activa)).toMatchObject({
      permitida: false,
      retryAfterSegundos: 180,
    });
  });
});
