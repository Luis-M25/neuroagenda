import { randomUUID } from 'node:crypto';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { PermisosService } from './permisos.service';

jest.setTimeout(30000);

describe('Permisos por rol (integración — TEST_DATABASE_URL)', () => {
  let prisma: PrismaService;
  let service: PermisosService;
  const usuarioIds: string[] = [];
  const rolIds: string[] = [];
  const permisoIds: string[] = [];

  const sufijo = () => randomUUID().slice(0, 8);

  async function crearPermiso(nombre: string) {
    const permiso = await prisma.permiso.create({
      data: { clave: `test_${nombre}_${sufijo()}`, nombre, categoria: 'Pruebas' },
    });
    permisoIds.push(permiso.id);
    return permiso;
  }

  async function crearRol(permisos: string[], sustituyePermisos = false) {
    const rol = await prisma.rol.create({
      data: {
        clave: `TEST_ROL_${sufijo()}`,
        nombre: 'Rol de prueba',
        sustituyePermisos,
        permisos: { create: permisos.map((permisoId) => ({ permisoId })) },
      },
    });
    rolIds.push(rol.id);
    return rol;
  }

  async function crearUsuario(rol: string, roles: string[] = []) {
    const usuario = await prisma.usuario.create({
      data: {
        email: `permisos-${sufijo()}@example.test`,
        passwordHash: 'x',
        rol,
        roles: { create: roles.map((rolId) => ({ rolId })) },
      },
    });
    usuarioIds.push(usuario.id);
    return usuario;
  }

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    service = new PermisosService(prisma, new AuditoriaService(prisma));
  });

  afterAll(async () => {
    try {
      await prisma.auditoria.deleteMany({
        where: { OR: [{ usuarioId: { in: usuarioIds } }, { entidadId: { in: rolIds } }] },
      });
      await prisma.usuario.deleteMany({ where: { id: { in: usuarioIds } } });
      await prisma.rol.deleteMany({ where: { id: { in: rolIds } } });
      await prisma.permiso.deleteMany({ where: { id: { in: permisoIds } } });
    } finally {
      await prisma.$disconnect();
    }
  });

  it('calcula permisos efectivos desde roles activos y roles que sustituyen al rol base', async () => {
    const permisoBase = await crearPermiso('base');
    const permisoExtra = await crearPermiso('extra');
    const rolBase = await crearRol([permisoBase.id]);
    const rolSustituto = await crearRol([permisoExtra.id], true);

    const usuarioBase = await crearUsuario('ADMISION', [rolBase.id]);
    expect(await service.efectivos(usuarioBase.id)).toEqual({
      roles: ['ADMISION', rolBase.clave],
      permisos: [permisoBase.clave],
    });

    const usuarioConExcepcion = await crearUsuario('ADMISION', [rolBase.id, rolSustituto.id]);
    const efectivos = await service.efectivos(usuarioConExcepcion.id);
    expect(efectivos.permisos).toEqual([permisoExtra.clave]);
    expect(efectivos.roles).toContain('ADMISION');
    expect(efectivos.roles).not.toContain(rolSustituto.clave);

    const rolInactivo = await prisma.rol.update({ where: { id: rolBase.id }, data: { activo: false } });
    expect(rolInactivo.activo).toBe(false);
    expect((await service.efectivos(usuarioBase.id)).permisos).toEqual([]);

    await prisma.rol.update({ where: { id: rolBase.id }, data: { activo: true } });
    await prisma.rol.update({ where: { id: rolSustituto.id }, data: { activo: false } });
    expect((await service.efectivos(usuarioConExcepcion.id)).permisos).toEqual([permisoBase.clave]);
  });

  it('mantiene acceso total a ADMIN y ADMISION_PRINCIPAL y vacía usuarios inactivos', async () => {
    const totalPermisos = await prisma.permiso.count();
    const admin = await crearUsuario('ADMIN');
    const principal = await crearUsuario('ADMISION_PRINCIPAL');
    const inactivo = await prisma.usuario.create({
      data: { email: `permisos-${sufijo()}@example.test`, passwordHash: 'x', rol: 'ADMISION', activo: false },
    });
    usuarioIds.push(inactivo.id);

    expect((await service.efectivos(admin.id)).permisos).toHaveLength(totalPermisos);
    expect((await service.efectivos(principal.id)).permisos).toHaveLength(totalPermisos);
    expect(await service.efectivos(inactivo.id)).toEqual({ roles: [], permisos: [] });
  });

  it('actualiza los permisos de un rol con auditoría y protege los roles principales', async () => {
    const permisoA = await crearPermiso('a');
    const permisoB = await crearPermiso('b');
    const rol = await crearRol([permisoA.id]);
    const actor = await crearUsuario('ADMIN');

    const actualizado = await service.actualizarPermisosRol(rol.id, [permisoB.id], actor.id);
    expect(actualizado.permisos.map(({ id }) => id)).toEqual([permisoB.id]);
    expect((await service.obtenerPermisosPorRol(rol.id)).permisos.map(({ clave }) => clave))
      .toEqual([permisoB.clave]);

    const auditoria = await prisma.auditoria.findFirst({
      where: { entidadId: rol.id, accion: 'ACTUALIZAR_PERMISOS_ROL' },
    });
    expect(JSON.parse(auditoria!.antes!)).toEqual({ permisos: [permisoA.clave] });
    expect(JSON.parse(auditoria!.despues!)).toEqual({ permisos: [permisoB.clave] });

    expect((await service.actualizarPermisosRol(rol.id, [], actor.id)).permisos).toEqual([]);
    expect((await service.obtenerPermisosPorRol(rol.id)).permisos).toEqual([]);

    await expect(service.actualizarPermisosRol(rol.id, ['no_existe'], actor.id))
      .rejects.toBeInstanceOf(BadRequestException);

    const admin = await prisma.rol.findUniqueOrThrow({ where: { clave: 'ADMIN' } });
    await expect(service.actualizarPermisosRol(admin.id, [permisoA.id], actor.id))
      .rejects.toBeInstanceOf(ForbiddenException);
  });
});
