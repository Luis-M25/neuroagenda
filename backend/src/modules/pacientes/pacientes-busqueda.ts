import type { Prisma } from '../../generated/prisma/client';
import { contieneBusqueda, filtroNombrePaciente, identidadPaciente } from '../../common/utils/busqueda-paciente';
import type { PrismaService } from '../../common/prisma.service';

type FiltrosPaciente = { nombre?: string; identificacion?: string; bloqueado?: boolean; q?: string };

export async function listarPacientes(prisma: PrismaService, filtros?: FiltrosPaciente, rol?: string) {
  const identificacion = typeof filtros?.identificacion === 'string' ? filtros.identificacion.trim() : '';
  const nombres = [filtroNombrePaciente(filtros?.nombre), filtroNombrePaciente(filtros?.q, true)]
    .filter((filtro) => filtro !== undefined);
  const where: Prisma.PacienteWhereInput = {
    AND: nombres,
    numeroIdentificacion: identificacion ? contieneBusqueda(identificacion) : undefined,
  };
  const orderBy = [{ apellidos: 'asc' }, { nombres: 'asc' }] satisfies Prisma.PacienteOrderByWithRelationInput[];
  if (rol === 'PORTERO') {
    if (!nombres.length && !identificacion) return [];
    return prisma.paciente.findMany({ where, orderBy, take: 30, select: identidadPaciente });
  }
  return prisma.paciente.findMany({ where: { ...where, bloqueado: filtros?.bloqueado }, orderBy });
}

export async function buscarPacientePorDocumento(prisma: PrismaService, numero: string, rol?: string) {
  const documento = numero.trim();
  const where: Prisma.PacienteWhereInput = { numeroIdentificacion: { equals: documento, mode: 'insensitive' } };
  const coincidencias = rol === 'PORTERO'
    ? await prisma.paciente.findMany({ where, select: identidadPaciente })
    : await prisma.paciente.findMany({ where, include: { inasistencias: true, antecedentes: true } });
  return coincidencias.find((paciente) => paciente.numeroIdentificacion === documento)
    ?? (coincidencias.length === 1 ? coincidencias[0] : null);
}
