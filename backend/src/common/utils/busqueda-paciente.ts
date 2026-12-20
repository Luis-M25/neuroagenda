import type { Prisma } from '../../generated/prisma/client';

export const identidadPaciente = {
  id: true, nombres: true, apellidos: true, numeroIdentificacion: true,
} satisfies Prisma.PacienteSelect;

export function contieneBusqueda(texto: string): Prisma.StringFilter {
  return { contains: texto.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' };
}

export function filtroNombrePaciente(texto?: string, incluirDocumento = false): Prisma.PacienteWhereInput | undefined {
  const terminos = typeof texto === 'string' ? texto.trim().split(/\s+/).filter(Boolean) : [];
  if (!terminos.length) return undefined;

  return {
    AND: [...new Set(terminos)].map((termino) => {
      const contiene = contieneBusqueda(termino);
      const OR: Prisma.PacienteWhereInput[] = [{ nombres: contiene }, { apellidos: contiene }];
      if (incluirDocumento) OR.push({ numeroIdentificacion: contiene });
      return { OR };
    }),
  };
}
