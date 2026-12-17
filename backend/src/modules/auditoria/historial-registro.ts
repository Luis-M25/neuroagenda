/** Qué registros de auditoría pertenecen a un registro concreto de la base. */
import type { Prisma } from '../../generated/prisma/client';
import type { PrismaService } from '../../common/prisma.service';
import { leerInstantanea } from './instantanea';
import { FUENTES_POR_ENTIDAD } from './rutas-auditables';

const SESIONES = ['INICIO_SESION', 'CERRAR_SESION'];
/** Registros que nombran al especialista en el detalle y forman parte de su ficha. */
const DEL_ESPECIALISTA = ['HorarioEspecialista', 'Pasante', 'BloqueoGrupal'];

/** Formularios de una consulta: se guardan con el id de la consulta, así que manda la entidad. */
const porConsulta = (entidad: string) => FUENTES_POR_ENTIDAD[entidad][0][1] === 'consultaId';

export async function leerRegistro(prisma: PrismaService, entidad: string, id: string) {
  if (!Object.hasOwn(FUENTES_POR_ENTIDAD, entidad)) return null;
  let ids = [id];
  if (entidad === 'Especialista') {
    const ficha = await prisma.especialista.findFirst({
      where: { OR: [{ id }, { usuarioId: id }] }, select: { id: true, usuarioId: true },
    });
    if (ficha) ids = [ficha.usuarioId, ficha.id];
  }
  return { ids, datos: await leerInstantanea(prisma, FUENTES_POR_ENTIDAD[entidad], ids[0]) };
}

export function sobreRegistro(entidad: string, [id, fichaId]: string[]): Prisma.AuditoriaWhereInput {
  if (porConsulta(entidad)) return { entidad, entidadId: id };
  return {
    accion: { notIn: SESIONES },
    OR: [
      { entidadId: { in: fichaId ? [id, fichaId] : [id] } },
      { detalle: { contains: `"${id}"` } },
      ...(fichaId ? [{ entidad: { in: DEL_ESPECIALISTA }, detalle: { contains: `"${fichaId}"` } }] : []),
    ],
  };
}
