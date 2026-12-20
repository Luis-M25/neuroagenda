import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor, RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants.js';
import { from, Observable } from 'rxjs';
import { concatMap, mergeMap } from 'rxjs/operators';
import { contextoAuditoria, type ContextoAuditoria } from './contexto-auditoria';
import { RegistroPeticionService } from './registro-peticion.service';
import { RUTAS_AUDITABLES, RUTAS_SIN_REGISTRO, type RutaAuditable } from './rutas-auditables';

/** «PATCH especialistas/:id», a partir de los decoradores del controlador. */
export function claveDeRuta(controlador: object, manejador: object): string | null {
  const metodo = Reflect.getMetadata(METHOD_METADATA, manejador) as RequestMethod | undefined;
  if (metodo === undefined || metodo === RequestMethod.GET) return null;
  const partes = [controlador, manejador].map((objetivo) => String(Reflect.getMetadata(PATH_METADATA, objetivo) ?? ''));
  return `${RequestMethod[metodo]} ${partes.join('/').split('/').filter(Boolean).join('/')}`;
}

function rutaDesconocida(clave: string): RutaAuditable {
  const [metodo, camino] = clave.split(' ');
  const recurso = camino.split('/')[0];
  return { accion: `${metodo}_${recurso}`.toUpperCase(), entidad: recurso, objetivo: 'id', fuentes: [] };
}

/**
 * Garantiza que toda modificación hecha por un usuario quede registrada: si ningún servicio la
 * registra, lo hace aquí; si la registra sin antes/después, se completa.
 * Un fallo al registrar no rompe la operación ya hecha, pero queda en el log.
 */
@Injectable()
export class AuditoriaInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditoriaInterceptor.name);

  constructor(private readonly registro: RegistroPeticionService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const peticion = context.switchToHttp().getRequest();
    const clave = claveDeRuta(context.getClass(), context.getHandler());
    if (!clave || !peticion.user?.sub || RUTAS_SIN_REGISTRO.has(clave)) return next.handle();

    const ruta = RUTAS_AUDITABLES[clave] ?? rutaDesconocida(clave);
    const { email, rol, roles } = peticion.user;
    const contexto: ContextoAuditoria = {
      actor: { correo: email, rol: roles?.includes('ADMIN') ? 'ADMIN' : rol },
      ip: peticion.ip,
      userAgent: peticion.headers?.['user-agent'],
      registros: [],
    };

    const previo = this.registro.antes(clave, ruta, peticion).catch(() => {
      this.avisar(clave, 'leer el estado previo');
      return { clave, ruta, antes: null, sujeto: {}, objetivo: peticion.params?.[ruta.objetivo] };
    });

    return from(previo).pipe(mergeMap((estado) =>
      new Observable<unknown>((suscriptor) => contextoAuditoria.run(contexto, () => next.handle().subscribe(suscriptor))).pipe(
        concatMap(async (respuesta) => {
          await this.registro.despues(estado, peticion, respuesta, contexto)
            .catch(() => this.avisar(clave, 'guardar el registro'));
          return respuesta;
        }),
      )));
  }

  private avisar(clave: string, paso: string) {
    // Sin el error: podría incluir datos de la petición.
    this.logger.warn(`Auditoría incompleta: no se pudo ${paso} de «${clave}»`);
  }
}
