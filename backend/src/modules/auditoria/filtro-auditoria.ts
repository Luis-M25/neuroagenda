/** Traduce los filtros de la pantalla (personas, fechas, acción) a una consulta de `Auditoria`. */
import type { Prisma } from '../../generated/prisma/client';
import type { PrismaService } from '../../common/prisma.service';
import { contieneBusqueda, filtroNombrePaciente } from '../../common/utils/busqueda-paciente';
import type { ConsultarAuditoriaDto } from './dto/consultar-auditoria.dto';

const MAXIMO_PERSONAS = 30;
const soloId = { select: { id: true } } as const;
const ids = (filas: Array<{ id: string }>) => filas.map((fila) => fila.id);
const terminosDe = (texto: string) => [...new Set(texto.trim().split(/\s+/).filter(Boolean))];

/** Cuentas cuyo correo o nombre (de la cuenta o de su ficha) contiene todos los términos. */
async function buscarCuentas(prisma: PrismaService, texto: string) {
  const AND = terminosDe(texto).map((termino) => {
    const contiene = contieneBusqueda(termino);
    const nombre = [{ nombres: contiene }, { apellidos: contiene }];
    return { OR: [
      { email: contiene }, { numeroIdentificacion: contiene }, ...nombre,
      { especialista: { is: { OR: [...nombre, { numeroIdentificacion: contiene }] } } },
      { administracion: { is: { OR: [...nombre, { numeroIdentificacion: contiene }] } } },
    ] };
  });
  return ids(await prisma.usuario.findMany({ where: { AND }, ...soloId, take: MAXIMO_PERSONAS }));
}

/** Todo lo que pertenece a esas personas: sus registros pueden apuntar a cualquiera de estos ids. */
async function idsRelacionados(prisma: PrismaService, pacientes: string[], cuentas: string[]) {
  const especialistas = cuentas.length
    ? ids(await prisma.especialista.findMany({ where: { usuarioId: { in: cuentas } }, ...soloId })) : [];
  const personas = [...pacientes, ...cuentas, ...especialistas];
  const registros = [...personas];
  const citas: string[] = [];
  if (especialistas.length) {
    const where = { especialistaId: { in: especialistas } };
    registros.push(...ids(await prisma.horarioEspecialista.findMany({ where, ...soloId })));
    registros.push(...ids(await prisma.pasante.findMany({ where, ...soloId })));
  }
  if (pacientes.length) {
    const where = { pacienteId: { in: pacientes } };
    const deConsulta = { consulta: where };
    const filas = await Promise.all([
      prisma.cita.findMany({ where, ...soloId }),
      prisma.consultaHCE.findMany({ where, ...soloId }),
      prisma.alergia.findMany({ where, ...soloId }),
      prisma.antecedente.findMany({ where, ...soloId }),
      prisma.signoVital.findMany({ where, ...soloId }),
      prisma.examenComplementario.findMany({ where, ...soloId }),
      prisma.pedidoExamen.findMany({ where: deConsulta, ...soloId }),
      prisma.auditoriaHCRevision.findMany({ where: deConsulta, ...soloId }),
    ]);
    registros.push(...filas.flatMap(ids));
    citas.push(...ids(filas[0]));
  }
  return { personas, registros, citas };
}

async function sobrePersonas(prisma: PrismaService, pacientes: string[], cuentas: string[]): Promise<Prisma.AuditoriaWhereInput> {
  if (!pacientes.length && !cuentas.length) return { id: { in: [] } };
  const { personas, registros, citas } = await idsRelacionados(prisma, pacientes, cuentas);
  return { OR: [
    { entidadId: { in: registros }, NOT: { accion: { in: ['INICIO_SESION', 'CERRAR_SESION'] } } },
    { entidadId: { in: cuentas }, accion: { in: ['INICIO_SESION', 'CERRAR_SESION'] } },
    ...personas.map((id) => ({ detalle: { contains: id } })),
    // Cancelaciones en bloque: el registro es del bloqueo y nombra las citas afectadas.
    ...citas.map((id) => ({ detalle: { contains: `"${id}"` } })),
  ] };
}

export async function filtroAuditoria(prisma: PrismaService, filtros: ConsultarAuditoriaDto) {
  const AND: Prisma.AuditoriaWhereInput[] = [];
  if (filtros.accion) AND.push({ accion: filtros.accion });
  if (filtros.entidad) AND.push({ entidad: filtros.entidad });
  if (filtros.usuarioId) AND.push({ usuarioId: filtros.usuarioId });
  if (filtros.desde || filtros.hasta) {
    // Días completos en hora de Ecuador.
    AND.push({ createdAt: {
      ...(filtros.desde && { gte: new Date(`${filtros.desde}T00:00:00.000-05:00`) }),
      ...(filtros.hasta && { lte: new Date(`${filtros.hasta}T23:59:59.999-05:00`) }),
    } });
  }
  if (filtros.quien?.trim()) {
    const correo = filtros.quien.trim().toLowerCase();
    AND.push({ OR: [
      { usuarioId: { in: await buscarCuentas(prisma, filtros.quien) } },
      // Cuentas ya eliminadas: queda el correo anotado en el registro.
      { usuarioId: null, detalle: { contains: `"correo":"${correo}` } },
    ] });
  }
  if (filtros.personaId) {
    const esPaciente = await prisma.paciente.findUnique({ where: { id: filtros.personaId }, ...soloId });
    AND.push(await sobrePersonas(prisma, esPaciente ? [filtros.personaId] : [], esPaciente ? [] : [filtros.personaId]));
  }
  if (filtros.afectado?.trim()) {
    const [pacientes, cuentas] = await Promise.all([
      prisma.paciente.findMany({ where: filtroNombrePaciente(filtros.afectado, true), ...soloId, take: MAXIMO_PERSONAS }),
      buscarCuentas(prisma, filtros.afectado),
    ]);
    AND.push(await sobrePersonas(prisma, ids(pacientes), cuentas));
  }
  return { AND } satisfies Prisma.AuditoriaWhereInput;
}
