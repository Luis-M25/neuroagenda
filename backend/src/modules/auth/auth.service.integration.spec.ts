/**
 * Test de INTEGRACION: requiere TEST_DATABASE_URL apuntando a una base desechable.
 * Usa PrismaService, JwtService, AuditoriaService y PermisosService reales, y limpia
 * los usuarios creados al finalizar.
 */
import { ConflictException, HttpException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { LoginThrottleService } from './login-throttle.service';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { PermisosService } from '../permisos/permisos.service';

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-secret';

jest.setTimeout(30000);

const TEST_EMAIL_PREFIX = 'test-auth-spec-';

describe('AuthService (integracion — TEST_DATABASE_URL)', () => {
  let prisma: PrismaService;
  let otherPrisma: PrismaService;
  let authService: AuthService;
  let otherAuthService: AuthService;
  let emailCounter = 0;
  let ipCounter = 0;
  const createdUserIds: string[] = [];

  function nextEmail(tag: string): string {
    emailCounter += 1;
    return `${TEST_EMAIL_PREFIX}${Date.now()}-${emailCounter}-${tag}@test.local`;
  }

  async function createTestUser(opts: {
    email: string;
    password: string;
    activo?: boolean;
    rol?: string;
  }) {
    const passwordHash = await bcrypt.hash(opts.password, 10);
    const user = await prisma.usuario.create({
      data: {
        email: opts.email,
        passwordHash,
        rol: opts.rol || 'ESPECIALISTA',
        activo: opts.activo ?? true,
      },
    });
    createdUserIds.push(user.id);
    return user;
  }

  async function cleanupTestData() {
    // Residuos de ejecuciones anteriores interrumpidas
    const stale = await prisma.usuario.findMany({
      where: { email: { startsWith: TEST_EMAIL_PREFIX } },
      select: { id: true },
    });
    const ids = [...new Set([...createdUserIds, ...stale.map((u) => u.id)])];
    if (ids.length === 0) return;
    // Auditoria no tiene onDelete: Cascade — se borra primero
    await prisma.auditoria.deleteMany({ where: { usuarioId: { in: ids } } });
    // Sesion y RefreshToken tienen onDelete: Cascade — se borran con el usuario
    await prisma.usuario.deleteMany({ where: { id: { in: ids } } });
    createdUserIds.length = 0;
  }

  function buildAuthService(client: PrismaService) {
    return new AuthService(
      client,
      new JwtService({ secret: process.env.JWT_SECRET }),
      new AuditoriaService(client),
      new PermisosService(client, new AuditoriaService(client)),
      new LoginThrottleService(),
    );
  }

  beforeAll(async () => {
    prisma = new PrismaService();
    otherPrisma = new PrismaService();
    await Promise.all([prisma.$connect(), otherPrisma.$connect()]);
    authService = buildAuthService(prisma);
    otherAuthService = buildAuthService(otherPrisma);
    await cleanupTestData();
  });

  afterAll(async () => {
    try {
      await cleanupTestData();
    } finally {
      await Promise.all([prisma.$disconnect(), otherPrisma.$disconnect()]);
    }
  });

  describe('login', () => {
    it('debe lanzar UnauthorizedException si el usuario no existe', async () => {
      await expect(
        authService.login({ email: nextEmail('noexiste'), password: 'Password1!' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('debe lanzar UnauthorizedException si el usuario esta inactivo', async () => {
      const email = nextEmail('inactivo');
      await createTestUser({ email, password: 'Password1!', activo: false });

      await expect(
        authService.login({ email, password: 'Password1!' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('debe lanzar UnauthorizedException si la contrasena es incorrecta', async () => {
      const email = nextEmail('wrongpass');
      await createTestUser({ email, password: 'correct-password' });

      await expect(
        authService.login({ email, password: 'wrong-password' }),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('debe permitir 5 intentos concurrentes y bloquear solo al confirmar el quinto fallo', async () => {
      const email = nextEmail('concurrente');
      await createTestUser({ email, password: 'correct-password' });
      ipCounter += 1;
      const ip = `10.0.0.${ipCounter}`;

      const resultados = await Promise.all(
        Array.from({ length: 10 }, async () => {
          try {
            await authService.login({ email, password: 'wrong-password' }, ip);
            return null;
          } catch (error) {
            return error as HttpException;
          }
        }),
      );

      const estados = resultados.map((error) => error?.getStatus());
      expect(estados.filter((estado) => estado === 401)).toHaveLength(4);
      expect(estados.filter((estado) => estado === 429)).toHaveLength(6);

      const respuestas = resultados
        .filter((error): error is HttpException => error?.getStatus() === 429)
        .map((error) => error.getResponse() as Record<string, unknown>);
      expect(respuestas.filter((respuesta) => respuesta.bloqueadoHasta)).toHaveLength(1);
      const cortas = respuestas.filter((respuesta) => !respuesta.bloqueadoHasta);
      expect(cortas).toHaveLength(5);
      expect(cortas.every((respuesta) => respuesta.retryAfterSegundos === 1)).toBe(true);
    });

    it('debe retornar tokens y persistir sesion + refreshToken en login exitoso', async () => {
      const email = nextEmail('ok');
      const user = await createTestUser({ email, password: 'Password1!', rol: 'ADMISION_PRINCIPAL' });

      const result = await authService.login({ email, password: 'Password1!' });

      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
      expect(result.refreshToken.length).toBe(96);
      expect(result.user.rol).toBe('ADMISION_PRINCIPAL');

      // Verificacion directa en DB real
      const refreshTokens = await prisma.refreshToken.findMany({ where: { usuarioId: user.id } });
      expect(refreshTokens.length).toBe(1);
      const sesiones = await prisma.sesion.findMany({ where: { usuarioId: user.id, revoked: false } });
      expect(sesiones.length).toBe(1);

      // ultimoAcceso actualizado
      const updated = await prisma.usuario.findUnique({ where: { id: user.id } });
      expect(updated!.ultimoAcceso).not.toBeNull();
    });
  });

  describe('refresh', () => {
    it('debe lanzar UnauthorizedException si el token no se encuentra', async () => {
      await expect(authService.refresh('invalid-token')).rejects.toThrow(UnauthorizedException);
    });

    it('rota el token: refresh valido funciona una vez y el token viejo queda inutilizable', async () => {
      const email = nextEmail('rotate');
      const user = await createTestUser({ email, password: 'Password1!' });
      const login = await authService.login({ email, password: 'Password1!' });

      const refreshed = await authService.refresh(login.refreshToken);
      expect(refreshed.accessToken).toBeDefined();
      expect(refreshed.refreshToken).toBeDefined();
      expect(refreshed.refreshToken).not.toBe(login.refreshToken);

      const sesiones = await prisma.sesion.findMany({ where: { usuarioId: user.id } });
      expect(sesiones.some((s) => s.revoked)).toBe(true);
      expect(sesiones.some((s) => !s.revoked)).toBe(true);

      await expect(authService.refresh(login.refreshToken)).rejects.toThrow(/reutilizado/);
      await expect(authService.refresh(refreshed.refreshToken)).rejects.toThrow(UnauthorizedException);
      expect(await prisma.sesion.count({ where: { usuarioId: user.id, revoked: false } })).toBe(0);
    });

    it('dos instancias con conexiones independientes dejan un único sucesor utilizable', async () => {
      const email = nextEmail('concurrent');
      const user = await createTestUser({ email, password: 'Password1!' });
      const login = await authService.login({ email, password: 'Password1!' });

      let arrivals = 0;
      let release!: () => void;
      const ready = new Promise<void>((resolve) => { release = resolve; });
      // Ambos clientes leen la sesión activa en PostgreSQL antes de competir por escribir.
      const lookups = [prisma, otherPrisma].map(({ sesion }) => {
        const findFirst = sesion.findFirst.bind(sesion);
        return jest.spyOn(sesion, 'findFirst').mockImplementation((args) =>
          findFirst(args).then(async (session) => {
            if (++arrivals === 2) release();
            await ready;
            return session;
          }, (error) => {
            release();
            throw error;
          }) as ReturnType<typeof findFirst>,
        );
      });
      const [first, second] = await Promise.allSettled([
        authService.refresh(login.refreshToken),
        otherAuthService.refresh(login.refreshToken),
      ]).finally(() => lookups.forEach((lookup) => lookup.mockRestore()));
      const winner = first.status === 'fulfilled' ? first : second;
      const loser = first.status === 'rejected' ? first : second;
      if (winner.status !== 'fulfilled' || loser.status !== 'rejected') {
        throw new Error('Debe haber exactamente una rotación exitosa');
      }
      expect(loser.reason).toBeInstanceOf(ConflictException);
      expect(await prisma.sesion.count({ where: { usuarioId: user.id, revoked: false } })).toBe(1);
      expect(await prisma.refreshToken.count({ where: { usuarioId: user.id, revokedAt: null } })).toBe(1);
      await expect(authService.refresh(winner.value.refreshToken)).resolves.toHaveProperty('accessToken');
    });
  });

    it('refresh rota token en la misma family y no crea family nueva', async () => {
      const email = nextEmail('same-family');
      const user = await createTestUser({ email, password: 'Password1!' });
      const login = await authService.login({ email, password: 'Password1!' });

      // Obtener family del token original
      const originalTokens = await prisma.refreshToken.findMany({
        where: { usuarioId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 1,
      });
      const originalFamily = originalTokens[0].family;

      const refreshed = await authService.refresh(login.refreshToken);
      expect(refreshed.accessToken).toBeDefined();
      expect(refreshed.refreshToken).toBeDefined();

      // Verificar que el nuevo token tiene la misma family
      const newTokens = await prisma.refreshToken.findMany({
        where: { usuarioId: user.id, revokedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 1,
      });
      expect(newTokens[0].family).toBe(originalFamily);

      // Solo hubo un nuevo token (no se creó una segunda family distinta)
      const allTokens = await prisma.refreshToken.findMany({
        where: { usuarioId: user.id },
      });
      const families = new Set(allTokens.map((t) => t.family));
      expect(families.size).toBe(1);
    });

    it('un token reutilizado revoca su familia sin afectar otra sesión del usuario', async () => {
      const email = nextEmail('reuse-detected');
      const user = await createTestUser({ email, password: 'Password1!' });
      const login = await authService.login({ email, password: 'Password1!' });
      const firstToken = await prisma.refreshToken.findFirstOrThrow({ where: { usuarioId: user.id } });
      const successor = await authService.refresh(login.refreshToken);
      const otherLogin = await authService.login({ email, password: 'Password1!' });
      await expect(
        authService.refresh(login.refreshToken),
      ).rejects.toThrow(/reutilizado/);

      const familyTokens = await prisma.refreshToken.findMany({
        where: { family: firstToken.family },
      });
      expect(familyTokens.every((t) => t.revokedAt !== null)).toBe(true);
      await expect(authService.refresh(successor.refreshToken)).rejects.toThrow(UnauthorizedException);
      await expect(authService.refresh(otherLogin.refreshToken)).resolves.toHaveProperty('accessToken');
    });

  describe('changePassword', () => {
    it('cambia la contrasena y revoca todos los tokens/sesiones en DB', async () => {
      const email = nextEmail('changepass');
      const user = await createTestUser({ email, password: 'Password1!' });
      await authService.login({ email, password: 'Password1!' });

      const result = await authService.changePassword(user.id, {
        currentPassword: 'Password1!',
        newPassword: 'NewPassword2!',
      });
      expect(result.message).toBe('Contrasena actualizada exitosamente');

      // Todos los refresh tokens y sesiones del usuario quedaron revocados
      const tokens = await prisma.refreshToken.findMany({ where: { usuarioId: user.id } });
      expect(tokens.length).toBeGreaterThan(0);
      expect(tokens.every((t) => t.revokedAt !== null)).toBe(true);
      const sesiones = await prisma.sesion.findMany({ where: { usuarioId: user.id } });
      expect(sesiones.every((s) => s.revoked)).toBe(true);

      // La contrasena vieja ya no sirve, la nueva si
      await expect(
        authService.login({ email, password: 'Password1!' }),
      ).rejects.toThrow(UnauthorizedException);
      const relogin = await authService.login({ email, password: 'NewPassword2!' });
      expect(relogin.accessToken).toBeDefined();
    });

    it('lanza UnauthorizedException si la contrasena actual es incorrecta', async () => {
      const email = nextEmail('changepass-wrong');
      const user = await createTestUser({ email, password: 'Password1!' });

      await expect(
        authService.changePassword(user.id, {
          currentPassword: 'WrongPassword1!',
          newPassword: 'NewPassword2!',
        }),
      ).rejects.toThrow(UnauthorizedException);
    });
  });
});
