import { randomUUID } from 'node:crypto';
import { UnauthorizedException, ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import { PrismaModule } from '../../common/prisma.module';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { AuthModule } from '../auth/auth.module';
import { AuthService } from '../auth/auth.service';
import { NotificacionesGateway } from '../notificaciones/websocket/notificaciones.gateway';
import { UsuariosController } from './usuarios.controller';
import { UsuariosService } from './usuarios.service';

const passwordInicial = 'Ficticia1!';
const passwordNueva = 'Renovada2!';

describe('Gestión del acceso de usuarios', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let auth: AuthService;
  let base: string;
  const ids: string[] = [];

  beforeAll(async () => {
    process.env.JWT_SECRET ||= 'test-jwt-gestion-cuentas';
    process.env.JWT_REFRESH_SECRET ||= 'test-refresh-gestion-cuentas';
    const modulo = await Test.createTestingModule({
      imports: [PrismaModule, AuditoriaModule, AuthModule],
      controllers: [UsuariosController],
      providers: [UsuariosService, {
        provide: NotificacionesGateway, useValue: { desconectarSesionesAnteriores: jest.fn() },
      }],
    }).compile();
    app = modulo.createNestApplication({ logger: false });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.listen(0, '127.0.0.1');
    prisma = app.get(PrismaService);
    auth = app.get(AuthService);
    base = await app.getUrl();
  });

  afterAll(async () => {
    if (!app) return;
    try {
      await prisma.auditoria.deleteMany({ where: { usuarioId: { in: ids } } });
      await prisma.usuario.deleteMany({ where: { id: { in: ids } } });
    } finally {
      await app.close();
    }
  });

  async function crearCuenta(rol: string) {
    const email = `cuenta-${randomUUID()}@example.test`;
    const usuario = await prisma.usuario.create({
      data: { rol, email, passwordHash: await bcrypt.hash(passwordInicial, 4) },
    });
    ids.push(usuario.id);
    return usuario;
  }

  function solicitud(path: string, token?: string, method = 'GET', data?: object) {
    const headers = new Headers();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (data) headers.set('Content-Type', 'application/json');
    return fetch(`${base}${path}`, { headers, method, body: data ? JSON.stringify(data) : undefined });
  }

  it('protege las cuentas principales y revoca acceso y renovación al desactivar o restablecer', async () => {
    const admin = await crearCuenta('ADMIN');
    const principal = await crearCuenta('ADMISION_PRINCIPAL');
    const destino = await crearCuenta('ESPECIALISTA');
    const administrador = (await auth.login({ email: admin.email, password: passwordInicial })).accessToken;
    const sesion = await auth.login({ email: destino.email, password: passwordInicial });
    const estado = `/usuarios/${destino.id}/disable`;
    const clave = `/usuarios/${destino.id}/reset-password`;

    expect((await solicitud(estado, undefined, 'PATCH', { disable: true })).status).toBe(401);
    expect((await solicitud(estado, sesion.accessToken, 'PATCH', { disable: true })).status).toBe(403);
    expect((await solicitud(`/usuarios/${principal.id}/disable`, administrador, 'PATCH', { disable: true })).status).toBe(403);
    expect((await solicitud(`/usuarios/${admin.id}/reset-password`, administrador, 'POST', { password: passwordNueva })).status).toBe(403);
    expect((await solicitud('/auth/profile', sesion.accessToken)).status).toBe(200);

    expect((await solicitud(estado, administrador, 'PATCH', { disable: true })).status).toBe(200);
    expect((await solicitud('/auth/profile', sesion.accessToken)).status).toBe(401);
    expect((await solicitud(estado, administrador, 'PATCH', { disable: false })).status).toBe(200);
    expect((await solicitud('/auth/profile', sesion.accessToken)).status).toBe(401);
    await expect(auth.refresh(sesion.refreshToken)).rejects.toBeInstanceOf(UnauthorizedException);

    const nuevaSesion = await auth.login({ email: destino.email, password: passwordInicial });
    expect((await solicitud(clave, administrador, 'POST', { password: passwordNueva })).status).toBe(201);
    expect((await solicitud('/auth/profile', nuevaSesion.accessToken)).status).toBe(401);
    await expect(auth.refresh(nuevaSesion.refreshToken)).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(auth.login({ email: destino.email, password: passwordInicial })).rejects.toThrow();
    await expect(auth.login({ email: destino.email, password: passwordNueva })).resolves.toHaveProperty('accessToken');
    const eventos = await prisma.auditoria.findMany({ where: { entidadId: destino.id, usuarioId: admin.id } });
    expect(eventos.map(({ accion }) => accion).sort()).toEqual(['ACTIVAR_USUARIO', 'DESACTIVAR_USUARIO', 'RESTABLECER_PASSWORD']);
    // El detalle solo anota el correo y el rol de quien actuó: ni contraseñas ni datos de la cuenta.
    expect(eventos.map(({ detalle }) => JSON.parse(detalle!))).toEqual(
      eventos.map(() => ({ actor: { correo: admin.email, rol: 'ADMIN' } })),
    );
    expect(JSON.stringify(eventos)).not.toMatch(new RegExp(`${passwordInicial}|${passwordNueva}|passwordHash`));
  });
});
