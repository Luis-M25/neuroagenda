import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { map, type Observable } from 'rxjs';
import { veContenidoClinico, type Actor } from '../auditoria/presentar-auditoria';

/** Recetas emitidas antes copiaban el diagnóstico clínico al final de su diagnóstico. */
const COPIA_EN_RECETA = /(^|;\s*)Discusión diagnóstica:[\s\S]*$/;

export const sinCopiaEnReceta = (texto: string | null) => texto?.replace(COPIA_EN_RECETA, '') || null;

/**
 * ADMIN y Admisión principal lo ven todo. Al especialista los servicios y HcePatientGuard
 * solo le entregan sus propias consultas, así que lo que recibe es suyo.
 */
const veDiagnosticoClinico = (actor: Actor) => veContenidoClinico(actor) || actor.rol === 'ESPECIALISTA';

function depurar(valor: unknown, clave: string, actor: Actor): unknown {
  if (Array.isArray(valor)) return valor.map((item) => depurar(item, clave, actor));
  if (typeof valor === 'string') {
    if (clave === 'diagnostico') return sinCopiaEnReceta(valor);
    // Copias firmadas que la revisión de auditoría entrega como texto JSON.
    if (clave !== 'snapshot') return valor;
    try {
      return JSON.stringify(depurar(JSON.parse(valor), '', actor));
    } catch {
      return valor;
    }
  }
  // Fechas y decimales se dejan tal cual.
  if (!valor || Object.getPrototypeOf(valor) !== Object.prototype) return valor;
  // La discusión es para los especialistas; de los demás roles solo Auditoría la conserva.
  if (clave === 'discusionDiagnostica' && actor.rol !== 'AUDITOR') return null;
  return Object.fromEntries(Object.entries(valor)
    .filter(([campo]) => campo !== 'diagnosticoClinico')
    .map(([campo, contenido]) => [campo, depurar(contenido, campo, actor)]));
}

/** Retira el diagnóstico clínico privado de cualquier respuesta JSON del controlador. */
@Injectable()
export class DiagnosticoPrivadoInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const actor: Actor = context.switchToHttp().getRequest().user ?? {};
    return next.handle().pipe(map((respuesta) => (veDiagnosticoClinico(actor) ? respuesta : depurar(respuesta, '', actor))));
  }
}
