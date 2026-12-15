import type { LoginBloqueo } from '@/lib/login-lockout';

export type LoginAlertKind = 'credentials' | 'throttled' | 'network' | 'unknown';

export type LoginAlert = {
  kind: LoginAlertKind;
  title: string;
  detail: string;
};

type ErrorData = {
  statusCode?: number;
  message?: string;
  intentosRestantes?: number;
  motivo?: string;
  retryAfterSegundos?: number;
  bloqueadoHasta?: string;
};

function datos(err: unknown): ErrorData {
  const apiError = err as { data?: ErrorData } | null | undefined;
  return apiError?.data ?? {};
}

/**
 * Convierte un 429 en la hora final del bloqueo. Se usa retryAfterSegundos
 * (no bloqueadoHasta) para no depender de la diferencia de relojes.
 */
export function getLoginBloqueo(err: unknown, ahora = Date.now()): LoginBloqueo | null {
  const data = datos(err);
  if (data.statusCode !== 429) return null;

  const segundos = data.retryAfterSegundos;
  if (typeof segundos !== 'number' || !Number.isFinite(segundos) || segundos <= 0) return null;

  return {
    motivo: data.motivo === 'cuenta' ? 'cuenta' : 'ip',
    fin: ahora + Math.ceil(segundos) * 1000,
  };
}

export function getLoginAlert(err: unknown): LoginAlert {
  const data = datos(err);
  const status = data.statusCode;
  const message = data.message || (err as { message?: string } | null)?.message || '';

  if (status === 429 || /demasiados intentos/i.test(message)) {
    return {
      kind: 'throttled',
      title: 'Demasiados intentos fallidos',
      detail: data.motivo === 'cuenta'
        ? 'El botón se habilitará automáticamente cuando termine la cuenta atrás.'
        : 'Se alcanzó el límite de solicitudes desde esta conexión. Espera un momento antes de volver a intentarlo.',
    };
  }

  if (status === 401 || /credenciales|unauthorized|invalida/i.test(message)) {
    const restantes = data.intentosRestantes;
    const detalleIntentos = typeof restantes === 'number' && restantes > 0
      ? ` ${restantes === 1 ? 'Te queda 1 intento' : `Te quedan ${restantes} intentos`} antes de un bloqueo temporal.`
      : ' Si no recuerdas tu contraseña, comunícate con la administración.';
    return {
      kind: 'credentials',
      title: 'Correo o contraseña incorrectos',
      detail: `Revisa los datos e inténtalo de nuevo.${detalleIntentos}`,
    };
  }

  if (!status && /fetch|red|conexi|expirada|caducado/i.test(message)) {
    return {
      kind: 'network',
      title: 'No pudimos conectar con el servidor',
      detail: 'Revisa tu conexión e inténtalo de nuevo.',
    };
  }

  return {
    kind: 'unknown',
    title: 'No se pudo iniciar sesión',
    detail: message || 'Inténtalo de nuevo en unos minutos.',
  };
}

export function formatearEspera(segundos: number): string {
  const total = Math.max(0, Math.ceil(segundos));
  const minutos = Math.floor(total / 60);
  const resto = total % 60;
  return `${minutos}:${resto.toString().padStart(2, '0')}`;
}
