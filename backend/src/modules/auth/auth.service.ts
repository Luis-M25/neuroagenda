import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Prisma } from '../../generated/prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomBytes, createHmac } from 'crypto';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { PermisosService } from '../permisos/permisos.service';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginThrottleService } from './login-throttle.service';
import { errorBloqueo, errorCredenciales } from './login-errors';
import { actualizarCredenciales, bloquearCuenta, exigirSesionVigente, hashearNuevaClave } from './sesiones-cuenta';

const REFRESH_TOKEN_BYTES = 48;
const REFRESH_TOKEN_EXPIRY_DAYS = 7;

// Hash ficticio con el mismo costo que los reales: iguala el tiempo de
// respuesta cuando el email no existe o la cuenta está inactiva.
const HASH_FICTICIO = bcrypt.hashSync('neuroagenda-login-ficticio', 10);

function computeRefreshHmac(token: string): string {
  const secret = process.env.JWT_REFRESH_SECRET;
  if (!secret) throw new Error('JWT_REFRESH_SECRET no está configurado');
  return createHmac('sha256', secret)
    .update(token)
    .digest('hex');
}

function generateOpaqueToken(): string {
  return randomBytes(REFRESH_TOKEN_BYTES).toString('hex');
}

function computeExpiry(): Date {
  const d = new Date();
  d.setDate(d.getDate() + REFRESH_TOKEN_EXPIRY_DAYS);
  return d;
}

async function lockRefreshFamily(tx: Prisma.TransactionClient, family: string) {
  // La rotación y la revocación se serializan incluso en instancias distintas.
  await tx.$queryRaw`
    SELECT id FROM "RefreshToken"
    WHERE family = ${family}
    ORDER BY "createdAt", id
    LIMIT 1 FOR UPDATE
  `;
}

function parseJwtExpiresIn(value: string | number | undefined): number {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string') return 900;
  const match = value.match(/(\d+)([smh])/);
  if (!match) return 900;
  const [, v, u] = match;
  const unit: Record<string, number> = { s: 1, m: 60, h: 3600 };
  return parseInt(v, 10) * (unit[u] || 1);
}

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private auditoriaService: AuditoriaService,
    private permisosService: PermisosService,
    private loginThrottle: LoginThrottleService,
  ) {}

  private async buildAuthPayload({ id: userId, email, rol, versionSesion }: {
    id: string; email: string; rol: string; versionSesion: number;
  }) {
    const [roles, permisos] = await Promise.all([
      this.permisosService.rolesEfectivos(userId),
      this.permisosService.permisosEfectivos(userId),
    ]);
    return { sub: userId, email, rol, roles, permisos, versionSesion };
  }

  private falloLogin(clave: string) {
    const resultado = this.loginThrottle.registrarFallo(clave);
    if (resultado.retryAfterSegundos !== undefined) {
      return errorBloqueo({
        retryAfterSegundos: resultado.retryAfterSegundos,
        bloqueadoHasta: resultado.bloqueadoHasta,
      });
    }
    return errorCredenciales(resultado.intentosRestantes);
  }

  private async issueTokens(user: { id: string; email: string; rol: string; versionSesion: number }) {
    const usuarioId = user.id;
    const payload = await this.buildAuthPayload(user);
    const jwtExpiresIn = (process.env.JWT_EXPIRES_IN as any) || '15m';
    const accessToken = this.jwtService.sign(payload, { expiresIn: jwtExpiresIn });
    const opaqueToken = generateOpaqueToken();
    const tokenHash = await bcrypt.hash(opaqueToken, 10);
    const family = randomBytes(16).toString('hex');

    const refreshHmac = computeRefreshHmac(opaqueToken);
    const expiresAt = computeExpiry();
    await this.prisma.$transaction(async (tx) => {
      exigirSesionVigente(await bloquearCuenta(tx, usuarioId), user.versionSesion);
      await tx.refreshToken.create({ data: { usuarioId, family, tokenHash, expiresAt } });
      await tx.sesion.create({ data: { usuarioId, refreshHash: refreshHmac, expiresAt } });
      await tx.usuario.update({ where: { id: usuarioId }, data: { ultimoAcceso: new Date() } });
      await this.auditoriaService.registrar({
        usuarioId, accion: 'INICIO_SESION', entidad: 'Usuario', entidadId: usuarioId,
        detalle: { email: user.email, rol: user.rol },
      }, tx);
    });

    return {
      accessToken,
      refreshToken: opaqueToken,
      expiresIn: parseJwtExpiresIn(jwtExpiresIn),
      payload,
    };
  }

  async login(dto: LoginDto, ip = 'desconocida') {
    const clave = this.loginThrottle.clave(dto.email, ip);
    const reserva = this.loginThrottle.reservar(clave);
    if (!reserva.permitida) throw errorBloqueo(reserva);

    let resuelto = false;
    try {
      const user = await this.prisma.usuario.findUnique({
        where: { email: dto.email },
        include: { administracion: { include: { permisos: true } } },
      });
      if (!user || !user.activo) {
        await bcrypt.compare(dto.password, HASH_FICTICIO);
        resuelto = true;
        throw this.falloLogin(clave);
      }
      const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
      if (!passwordValid) {
        resuelto = true;
        throw this.falloLogin(clave);
      }
      this.loginThrottle.registrarExito(clave);
      resuelto = true;
      const tokens = await this.issueTokens(user);
      return {
        ...tokens,
        user: {
          id: user.id,
          email: user.email,
          rol: user.rol,
          roles: tokens.payload.roles,
          permisos: tokens.payload.permisos,
          administracion: user.administracion
            ? { permisos: user.administracion.permisos }
            : undefined,
        },
      };
    } finally {
      if (!resuelto) this.loginThrottle.liberar(clave);
    }
  }

  // evita O(n) bcrypt scan: HMAC lookup via Sesion table (indexed refreshHash)
  async refresh(refreshToken: string) {
    const refreshHmac = computeRefreshHmac(refreshToken);

    const sesion = await this.prisma.sesion.findFirst({
      where: { refreshHash: refreshHmac, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });
    if (!sesion) throw new UnauthorizedException('Refresh token invalido');

    // Incluir tokens revocados para detectar reuso de family
    const candidates = await this.prisma.refreshToken.findMany({
      where: {
        usuarioId: sesion.usuarioId,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    let matchedRecord: (typeof candidates)[number] | null = null;
    for (const candidate of candidates) {
      const ok = await bcrypt.compare(refreshToken, candidate.tokenHash);
      if (ok) {
        matchedRecord = candidate;
        break;
      }
    }

    if (!matchedRecord) {
      await this.prisma.sesion.updateMany({
        where: { usuarioId: sesion.usuarioId, refreshHash: refreshHmac, revoked: false },
        data: { revoked: true, revokedAt: new Date() },
      });
      throw new UnauthorizedException('Refresh token invalido');
    }

    // Reuso: token ya revocado de la misma family
    if (matchedRecord.revokedAt) {
      if (!sesion.revoked && matchedRecord.replacedById) {
        throw new ConflictException('La sesión ya se renovó en otra solicitud');
      }
      const revokedAt = new Date();
      if (!matchedRecord.replacedById) {
        if (!sesion.revoked) await this.prisma.sesion.updateMany({
          where: { id: sesion.id, revoked: false }, data: { revoked: true, revokedAt },
        });
        throw new UnauthorizedException('Refresh token invalido');
      }
      const affected = await this.prisma.$transaction(async (tx) => {
        await lockRefreshFamily(tx, matchedRecord.family);
        return tx.refreshToken.updateMany({
          where: { family: matchedRecord.family, revokedAt: null },
          data: { revokedAt },
        });
      });
      if (affected.count) await this.auditoriaService.registrar({
        usuarioId: matchedRecord.usuarioId,
        accion: 'TOKEN_REUSE_DETECTED',
        entidad: 'RefreshToken',
        entidadId: matchedRecord.id,
        detalle: { family: matchedRecord.family },
      });
      throw new UnauthorizedException(
        'Token reutilizado detectado. Se ha revocado toda la sesion por seguridad.',
      );
    }

    const user = await this.prisma.usuario.findUnique({
      where: { id: matchedRecord.usuarioId },
      include: { administracion: { include: { permisos: true } } },
    });
    if (!user || !user.activo) throw new UnauthorizedException('Usuario invalido');

    // Rotación en LA MISMA family — NO llamar issueTokens()
    const newOpaqueToken = generateOpaqueToken();
    const newTokenHash = await bcrypt.hash(newOpaqueToken, 10);
    const payload = await this.buildAuthPayload(user);
    const jwtExpiresIn = (process.env.JWT_EXPIRES_IN as any) || '15m';
    const accessToken = this.jwtService.sign(payload, { expiresIn: jwtExpiresIn });
    const expiresAt = computeExpiry();
    await this.prisma.$transaction(async (tx) => {
      exigirSesionVigente(await bloquearCuenta(tx, user.id), user.versionSesion);
      await lockRefreshFamily(tx, matchedRecord.family);
      const now = new Date();
      const claimed = await tx.sesion.updateMany({
        where: { id: sesion.id, revoked: false, expiresAt: { gt: now } },
        data: { revoked: true, revokedAt: now },
      });
      if (!claimed.count) throw new ConflictException('La sesión ya no se puede renovar');
      const consumed = await tx.refreshToken.updateMany({
        where: { id: matchedRecord.id, revokedAt: null, expiresAt: { gt: now } },
        data: { revokedAt: now },
      });
      if (!consumed.count) throw new UnauthorizedException('Refresh token invalido');
      const successor = await tx.refreshToken.create({
        data: { usuarioId: user.id, family: matchedRecord.family, tokenHash: newTokenHash, expiresAt },
      });
      await tx.refreshToken.update({
        where: { id: matchedRecord.id },
        data: { replacedById: successor.id },
      });
      await tx.sesion.create({
        data: { usuarioId: user.id, refreshHash: computeRefreshHmac(newOpaqueToken), expiresAt },
      });
    });

    return {
      accessToken,
      refreshToken: newOpaqueToken,
      expiresIn: parseJwtExpiresIn(jwtExpiresIn),
      user: {
        id: user.id,
        email: user.email,
        rol: user.rol,
        roles: payload.roles,
        permisos: payload.permisos,
        administracion: user.administracion ? { permisos: user.administracion.permisos } : undefined,
      },
    };
  }

  async revoke(refreshToken: string) {
    const refreshHmac = computeRefreshHmac(refreshToken);
    const sesion = await this.prisma.sesion.findFirst({
      where: { refreshHash: refreshHmac, revoked: false },
      orderBy: { createdAt: 'desc' },
    });
    if (!sesion) return;

    await this.prisma.sesion.update({
      where: { id: sesion.id },
      data: { revoked: true, revokedAt: new Date() },
    });
    await this.prisma.refreshToken.updateMany({
      where: { usuarioId: sesion.usuarioId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.usuario.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Usuario no encontrado');
    const passwordValid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!passwordValid) throw new UnauthorizedException('Contrasena actual incorrecta');
    const passwordHash = await hashearNuevaClave(dto.newPassword);
    await this.prisma.$transaction(async (tx) => {
      exigirSesionVigente(await bloquearCuenta(tx, userId), user.versionSesion);
      await actualizarCredenciales(tx, userId, { passwordHash });
    });
    return { message: 'Contrasena actualizada exitosamente', success: true };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.usuario.findUnique({
      where: { id: userId },
      include: { administracion: { include: { permisos: true } }, especialista: true },
    });
    if (!user) throw new UnauthorizedException('Usuario no encontrado');
    const [roles, permisos] = await Promise.all([
      this.permisosService.rolesEfectivos(userId),
      this.permisosService.permisosEfectivos(userId),
    ]);
    const { passwordHash, versionSesion, ...safe } = user;
    return { ...safe, roles, permisos };
  }
}
