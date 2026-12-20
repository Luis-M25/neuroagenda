import type { ExecutionContext } from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import type { ThrottlerModuleOptions } from '@nestjs/throttler';

/** Solicitudes por minuto de cada persona con sesión. */
export const LIMITE_USUARIO = 240;
/** Solicitudes por minuto de cada IP sin sesión: alcanza para una oficina que comparte la misma IP. */
export const LIMITE_SIN_SESION = 600;
/** Intentos de inicio de sesión por minuto e IP; además, cada cuenta se bloquea tras 5 fallos. */
export const LIMITE_INICIO_SESION = 30;

const MINUTO = 60_000;

type Solicitud = { headers?: Record<string, string | string[] | undefined>; ip?: string };
interface Actor { clave: string; conSesion: boolean }

/**
 * Identifica quién hace la solicitud para contarla. Con un token válido cuenta el usuario;
 * sin él, la IP. Contar siempre por IP juntaba a todo el personal que sale a internet con
 * la misma IP y los devolvía al inicio de sesión. La firma se verifica para que un token
 * inventado no sirva para cambiar de contador.
 */
export function crearIdentificador(jwt: JwtService) {
  const conocidos = new WeakMap<object, Actor>();
  return (req: Solicitud): Actor => {
    let actor = conocidos.get(req);
    if (!actor) {
      actor = identificar(req, jwt);
      conocidos.set(req, actor);
    }
    return actor;
  };
}

function identificar(req: Solicitud, jwt: JwtService): Actor {
  const encabezado = req.headers?.authorization;
  const valor = Array.isArray(encabezado) ? encabezado[0] : encabezado;
  if (valor?.startsWith('Bearer ')) {
    try {
      const { sub } = jwt.verify<{ sub?: string }>(valor.slice(7));
      if (sub) return { clave: `usuario:${sub}`, conSesion: true };
    } catch {
      // Token vencido o falso: se cuenta por IP.
    }
  }
  return { clave: `ip:${req.ip ?? 'desconocida'}`, conSesion: false };
}

export function opcionesLimite(jwt: JwtService): ThrottlerModuleOptions {
  const actor = crearIdentificador(jwt);
  return {
    throttlers: [{
      ttl: MINUTO,
      limit: (context: ExecutionContext) =>
        (actor(context.switchToHttp().getRequest()).conSesion ? LIMITE_USUARIO : LIMITE_SIN_SESION),
    }],
    getTracker: (req) => actor(req).clave,
  };
}
