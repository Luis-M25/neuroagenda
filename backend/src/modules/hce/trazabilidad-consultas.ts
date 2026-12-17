import type { Prisma } from '../../generated/prisma/client';

const nombres = { select: { nombres: true, apellidos: true } } as const;
const unir = (persona?: { nombres: string | null; apellidos: string | null } | null) =>
  [persona?.nombres, persona?.apellidos].filter(Boolean).join(' ') || null;

/**
 * Consultas con su profesional y las versiones anteriores de la enfermedad actual.
 * Sin permiso clínico solo salen fechas, profesional y autores.
 */
export async function consultasConVersiones(tx: Prisma.TransactionClient, pacienteId: string, clinico: boolean) {
  const consultas = await tx.consultaHCE.findMany({
    where: { pacienteId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true, createdAt: true, updatedAt: true, firmada: true, firmadaEn: true,
      especialista: { select: { nombres: true, apellidos: true, especialidad: true } },
      motivoConsulta: clinico, enfermedadActual: clinico,
    },
  });
  if (!consultas.length) return [];
  const versiones = await tx.consultaVersion.findMany({
    where: { consultaId: { in: consultas.map(({ id }) => id) }, motivoCambio: 'ENFERMEDAD_ACTUAL' },
    orderBy: { version: 'desc' },
    select: { id: true, consultaId: true, createdAt: true, usuarioId: true, snapshot: clinico },
  });
  const autores = versiones.length ? await tx.usuario.findMany({
    where: { id: { in: [...new Set(versiones.map(({ usuarioId }) => usuarioId))] } },
    select: { id: true, nombres: true, apellidos: true, especialista: nombres, administracion: nombres },
  }) : [];
  const porId = new Map(autores.map((usuario) => [usuario.id, unir(usuario.especialista ?? usuario.administracion ?? usuario)]));

  return consultas.map(({ especialista, ...consulta }) => ({
    ...consulta,
    profesional: unir(especialista),
    especialidad: especialista?.especialidad ?? null,
    versiones: versiones.filter((version) => version.consultaId === consulta.id).map(({ id, createdAt, usuarioId, snapshot }) => ({
      id,
      reemplazadaEn: createdAt,
      autor: porId.get(usuarioId) ?? null,
      ...(snapshot && { texto: (JSON.parse(snapshot) as { enfermedadActual?: string }).enfermedadActual ?? '' }),
    })),
  }));
}
