import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import type { Prisma } from '../../generated/prisma/client';

export interface TokenDeCuenta {
  sub: string;
  versionSesion?: number;
}

interface EstadoCuenta {
  activo: boolean;
  versionSesion: number;
}

export function exigirSesionVigente<T extends EstadoCuenta>(usuario: T | null, version: number): T {
  if (!usuario?.activo || usuario.versionSesion !== version) {
    throw new UnauthorizedException('La sesión ya no está vigente');
  }
  return usuario;
}

export async function usuarioDeSesion(prisma: Pick<Prisma.TransactionClient, 'usuario'>, token: TokenDeCuenta) {
  const usuario = await prisma.usuario.findUnique({
    where: { id: token.sub },
    select: { id: true, email: true, rol: true, activo: true, versionSesion: true },
  });
  // Los JWT emitidos antes de la migración corresponden a la versión inicial.
  return exigirSesionVigente(usuario, token.versionSesion ?? 0);
}

export async function bloquearCuenta(tx: Prisma.TransactionClient, usuarioId: string) {
  const [cuenta] = await tx.$queryRaw<EstadoCuenta[]>`
    SELECT activo, "versionSesion" FROM "Usuario" WHERE id = ${usuarioId} FOR UPDATE
  `;
  return cuenta ?? null;
}

export async function actualizarCredenciales(
  tx: Prisma.TransactionClient,
  usuarioId: string,
  cambio: { activo?: boolean; passwordHash?: string },
) {
  const usuario = await tx.usuario.update({
    where: { id: usuarioId },
    data: { ...cambio, versionSesion: { increment: 1 } },
    select: { id: true, email: true, activo: true, versionSesion: true },
  });
  const revokedAt = new Date();
  await tx.sesion.updateMany({
    where: { usuarioId, revoked: false },
    data: { revoked: true, revokedAt },
  });
  await tx.refreshToken.updateMany({
    where: { usuarioId, revokedAt: null },
    data: { revokedAt },
  });
  return usuario;
}

export function hashearNuevaClave(password: string) {
  if (bcrypt.truncates(password)) throw new BadRequestException('La contraseña supera el límite de 72 bytes');
  return bcrypt.hash(password, 10);
}
