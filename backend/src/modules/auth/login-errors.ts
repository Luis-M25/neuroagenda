import { HttpException, HttpStatus, UnauthorizedException } from '@nestjs/common';

const MENSAJE_CREDENCIALES = 'Credenciales inválidas';
const MENSAJE_BLOQUEO =
  'Demasiados intentos fallidos. Inténtelo de nuevo cuando termine el bloqueo.';

export function errorCredenciales(intentosRestantes: number): UnauthorizedException {
  return new UnauthorizedException({
    message: MENSAJE_CREDENCIALES,
    intentosRestantes,
  });
}

export function errorBloqueo(reserva: {
  retryAfterSegundos: number;
  bloqueadoHasta?: string;
}): HttpException {
  return new HttpException(
    {
      message: MENSAJE_BLOQUEO,
      motivo: 'cuenta',
      retryAfterSegundos: reserva.retryAfterSegundos,
      ...(reserva.bloqueadoHasta ? { bloqueadoHasta: reserva.bloqueadoHasta } : {}),
    },
    HttpStatus.TOO_MANY_REQUESTS,
  );
}
