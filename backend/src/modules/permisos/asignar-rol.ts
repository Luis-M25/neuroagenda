import type { Prisma } from '../../generated/prisma/client';

export function asignarRol(clave: string): Prisma.UsuarioRolCreateNestedManyWithoutUsuarioInput {
  return { create: { rol: { connect: { clave } } } };
}
