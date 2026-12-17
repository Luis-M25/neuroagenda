import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { conActor, type ContextoAuditoria } from './contexto-auditoria';
import { diferencia, esCampoSecreto, leerInstantanea, type Instantanea } from './instantanea';
import { esRutaClinica, type RutaAuditable } from './rutas-auditables';

export interface PeticionAuditada {
  params: Record<string, string>;
  body?: unknown;
  user: { sub: string };
}

export interface Previo {
  clave: string;
  ruta: RutaAuditable;
  objetivo?: string;
  antes: Instantanea | null;
  sujeto: Sujeto;
}

type Sujeto = { pacienteId?: string; especialistaId?: string; consultaId?: string; derivacionId?: string; nuevoRegistroId?: string };
type Cambios = { antes?: Instantanea; despues?: Instantanea };

const texto = (valor: unknown) => (typeof valor === 'string' && valor ? valor : undefined);

/** Escribe o completa el registro de una petición que modificó datos. */
@Injectable()
export class RegistroPeticionService {
  constructor(private readonly prisma: PrismaService) {}

  /** Antes de atender la petición: tras un borrado ya no habría a quién leer. */
  async antes(clave: string, ruta: RutaAuditable, peticion: PeticionAuditada): Promise<Previo> {
    const objetivo = ruta.objetivo === '@actor' ? peticion.user.sub
      : ruta.objetivo === '@respuesta' ? undefined : peticion.params[ruta.objetivo];
    const antes = objetivo && ruta.fuentes.length ? await leerInstantanea(this.prisma, ruta.fuentes, objetivo) : null;
    return { clave, ruta, objetivo, antes, sujeto: await this.sujeto(clave, ruta, peticion.params, antes) };
  }

  async despues(previo: Previo, peticion: PeticionAuditada, respuesta: unknown, contexto: ContextoAuditoria) {
    const { ruta } = previo;
    // Respondió que falta una decisión: todavía no cambió nada.
    if (!contexto.registros.length && (respuesta as { requiereAccion?: boolean } | null)?.requiereAccion) return;
    const resultado = respuesta as { id?: unknown; nuevaCita?: { id?: unknown } } | null | undefined;
    const creado = texto(resultado?.id);
    const objetivo = previo.objetivo ?? creado;
    const despues = objetivo && ruta.fuentes.length ? await leerInstantanea(this.prisma, ruta.fuentes, objetivo) : null;
    const cambios: Cambios = diferencia(previo.antes, despues, ruta.contexto);
    const nuevo = texto(resultado?.nuevaCita?.id);
    const sujeto = {
      ...await this.sujeto(previo.clave, ruta, peticion.params, despues ?? previo.antes), ...previo.sujeto,
      ...(nuevo && { nuevoRegistroId: nuevo }),
    };
    if (contexto.registros.length) return this.completar(contexto.registros, objetivo, cambios, sujeto);
    if (ruta.unaVez && await this.prisma.auditoria.count({ where: { entidadId: objetivo, accion: ruta.accion } })) return;

    const cuerpo = (typeof peticion.body === 'object' && peticion.body ? peticion.body : {}) as Record<string, unknown>;
    const campos = Object.keys(cuerpo).filter((campo) => !esCampoSecreto(campo) && !/^motivo/i.test(campo));
    const detalle = JSON.stringify({
      ...sujeto,
      ...(campos.length && { campos }),
      ...(esRutaClinica(previo.clave) && { clinico: true }),
    });
    await this.prisma.auditoria.create({
      data: {
        usuarioId: peticion.user.sub,
        accion: ruta.accion,
        entidad: ruta.entidad,
        entidadId: objetivo,
        detalle: conActor(detalle, contexto.actor),
        motivo: texto(cuerpo.motivo) ?? texto(cuerpo.motivoCambio) ?? texto(cuerpo.motivoCancelacion),
        antes: serializar(cambios.antes),
        despues: serializar(cambios.despues),
        ipAddress: contexto.ip,
        userAgent: contexto.userAgent,
      },
    });
  }

  /** El servicio ya registró: se le añade el antes/después y de quién se trata, sin duplicar. */
  private async completar(ids: string[], objetivo: string | undefined, cambios: Cambios, sujeto: Sujeto) {
    const filas = await this.prisma.auditoria.findMany({ where: { id: { in: ids } } });
    const principal = filas.find((fila) => fila.entidadId === objetivo) ?? (filas.length === 1 ? filas[0] : undefined);
    for (const fila of filas) {
      let propios: Cambios = fila === principal ? cambios : {};
      // Altas múltiples (varios exámenes): cada registro anota lo que creó.
      if (fila !== principal && !fila.despues && fila.entidadId && /^(CREAR|REGISTRAR)_/.test(fila.accion)) {
        const modelo = fila.entidad[0].toLowerCase() + fila.entidad.slice(1);
        propios = diferencia(null, await leerInstantanea(this.prisma, [[modelo, 'id']], fila.entidadId));
      }
      const detalle = fila.detalle ? JSON.parse(fila.detalle) : {};
      await this.prisma.auditoria.update({
        where: { id: fila.id },
        data: {
          antes: combinar(fila.antes, propios.antes),
          despues: combinar(fila.despues, propios.despues),
          detalle: JSON.stringify({ ...sujeto, ...detalle }),
        },
      });
    }
  }

  private async sujeto(clave: string, ruta: RutaAuditable, params: Record<string, string>, registro: Instantanea | null): Promise<Sujeto> {
    const especialistaId = ['HorarioEspecialista', 'Pasante'].includes(ruta.entidad)
      ? texto(registro?.especialistaId) ?? params.especialistaId : undefined;
    const citaId = params.citaId ?? (ruta.entidad === 'Cita' ? params.id : undefined);
    const consultaId = params.consultaId ?? (/ hce\/consulta\/:id/.test(clave) ? params.id : texto(registro?.consultaId));
    // Permiten que el historial de la consulta o de la derivación incluya lo que se les agregó.
    const derivacionId = texto(registro?.derivacionId);
    const padres = { ...(consultaId && { consultaId }), ...(derivacionId && { derivacionId }) };
    const directo = texto(registro?.pacienteId) ?? (/ (hce\/paciente|pacientes)\/:id/.test(clave) ? params.id : undefined);
    if (directo) return { ...padres, pacienteId: directo };
    const where = { select: { pacienteId: true } } as const;
    const origen = citaId ? await this.prisma.cita.findUnique({ where: { id: citaId }, ...where })
      : consultaId ? await this.prisma.consultaHCE.findUnique({ where: { id: consultaId }, ...where }) : null;
    return { ...padres, ...(origen && { pacienteId: origen.pacienteId }), ...(especialistaId && { especialistaId }) };
  }
}

const serializar = (valor?: Instantanea) => (valor && Object.keys(valor).length ? JSON.stringify(valor) : null);

/** Lo que anotó el servicio manda sobre lo leído por el interceptor. */
function combinar(previo: string | null, nuevo?: Instantanea) {
  if (!nuevo || !Object.keys(nuevo).length) return previo;
  if (!previo) return JSON.stringify(nuevo);
  const anterior: unknown = JSON.parse(previo);
  if (typeof anterior !== 'object' || anterior === null || Array.isArray(anterior)) return previo;
  return JSON.stringify({ ...nuevo, ...anterior });
}
