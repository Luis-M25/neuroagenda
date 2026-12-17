import { BadRequestException, ConflictException, ForbiddenException, ValidationPipe, type Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaModule } from '../../common/prisma.module';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { AccesoCuentaService } from './acceso-cuenta.service';
import { AdminsModule } from './admins.module';
import { accesoDe, bloqueoDeAcceso, type Actor } from './acceso-cuenta';
import { AdminsService } from './admins.service';
import { CreateAdminDto, UpdateAdminDto } from './dto/create-admin.dto';

const CEDULA = '1710034065';
const OTRA_CEDULA = '0926687856';

const total: Actor = { sub: 'jefe', rol: 'ADMISION_PRINCIPAL', roles: ['ADMISION_PRINCIPAL'], permisos: ['gestionar_permisos', 'gestionar_administradores'] };
const sinPermiso: Actor = { sub: 'otro', rol: 'ADMISION', roles: ['ADMISION'], permisos: ['gestionar_administradores'] };
const delegado: Actor = { ...sinPermiso, permisos: ['gestionar_administradores', 'gestionar_permisos'] };

const rol = (clave: string, sustituyePermisos = false) => ({ rol: { clave, activo: true, sustituyePermisos } });

function crear({ roles = [rol('ADMISION')], rolBase = 'ADMISION', ficha = true, repetido = false } = {}) {
  const cuenta = {
    id: 'a1', email: 'a@example.test', rol: rolBase, passwordHash: 'x', roles,
    administracion: ficha ? { tipoIdentificacion: 'CEDULA', numeroIdentificacion: CEDULA } : null,
  };
  const tx = {
    usuario: { update: jest.fn() },
    administracion: { update: jest.fn(), create: jest.fn() },
  };
  const prisma = {
    usuario: {
      findUnique: jest.fn(async ({ where }) => (where.id ? cuenta : null)),
      create: jest.fn(async (args) => ({ id: 'nueva', passwordHash: 'x', ...args.data })),
      delete: jest.fn(),
    },
    administracion: { findFirst: jest.fn(async () => (repetido ? { id: 'ajena' } : null)) },
    $transaction: jest.fn(async (hacer) => hacer(tx)),
  };
  const auditoria = { registrar: jest.fn() };
  return { prisma, tx, auditoria, servicio: new AdminsService(prisma as never, auditoria as never) };
}

const alta = {
  email: 'n@example.test', password: 'Ficticia1!', nombres: 'Ana', apellidos: 'Luna',
  tipoIdentificacion: 'CEDULA', numeroIdentificacion: CEDULA, telefono: '0991234567',
};

describe('AdminsService: identificación', () => {
  it('guarda el cambio de cédula o pasaporte al editar', async () => {
    const { servicio, tx } = crear();
    await servicio.update('a1', { numeroIdentificacion: ` ${OTRA_CEDULA} ` }, total);
    expect(tx.administracion.update).toHaveBeenLastCalledWith({
      where: { usuarioId: 'a1' }, data: { tipoIdentificacion: 'CEDULA', numeroIdentificacion: OTRA_CEDULA },
    });

    await servicio.update('a1', { tipoIdentificacion: 'PASAPORTE', numeroIdentificacion: 'ab12345' }, total);
    expect(tx.administracion.update).toHaveBeenLastCalledWith({
      where: { usuarioId: 'a1' }, data: { tipoIdentificacion: 'PASAPORTE', numeroIdentificacion: 'AB12345' },
    });
  });

  it.each([
    ['CEDULA', '1710034064'], ['PASAPORTE', 'AB1'], ['RUC', CEDULA],
  ])('rechaza el documento inválido %s %s sin escribir nada', async (tipoIdentificacion, numeroIdentificacion) => {
    const { servicio, prisma } = crear();
    await expect(servicio.update('a1', { tipoIdentificacion, numeroIdentificacion }, total)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rechaza una identificación de otro administrador, excluyendo la propia cuenta de la búsqueda', async () => {
    const { servicio, prisma } = crear({ repetido: true });
    await expect(servicio.update('a1', { numeroIdentificacion: OTRA_CEDULA }, total)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.administracion.findFirst).toHaveBeenCalledWith({
      where: { numeroIdentificacion: { equals: OTRA_CEDULA, mode: 'insensitive' }, usuarioId: { not: 'a1' } },
      select: { id: true },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('no revalida un documento sin cambios y descarta las partes antiguas del nombre', async () => {
    const { servicio, prisma, tx } = crear({ repetido: true });
    await servicio.update('a1', { nombres: 'Ana María', tipoIdentificacion: 'CEDULA', numeroIdentificacion: CEDULA, direccion: '' }, total);
    expect(prisma.administracion.findFirst).not.toHaveBeenCalled();
    expect(tx.administracion.update).toHaveBeenCalledWith({
      where: { usuarioId: 'a1' }, data: { nombres: 'Ana María', primerNombre: null, segundoNombre: null, direccion: '' },
    });
  });

  it('crea la ficha de una cuenta que no la tenía, en vez de fallar', async () => {
    const { servicio, tx } = crear({ ficha: false, rolBase: 'ADMISION_PRINCIPAL' });
    await servicio.update('a1', {
      nombres: 'Ana', apellidos: 'Luna', tipoIdentificacion: 'CEDULA', numeroIdentificacion: CEDULA, telefono: '0991234567',
    }, total);
    expect(tx.administracion.update).not.toHaveBeenCalled();
    expect(tx.administracion.create).toHaveBeenCalledWith({ data: {
      usuarioId: 'a1', nombres: 'Ana', apellidos: 'Luna', tipoIdentificacion: 'CEDULA', numeroIdentificacion: CEDULA,
      telefono: '0991234567', direccion: '',
    } });
  });

  it('valida el documento también al crear', async () => {
    const { servicio, prisma } = crear();
    await expect(servicio.create({ ...alta, numeroIdentificacion: '123' }, total)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.usuario.create).not.toHaveBeenCalled();
  });
});

describe('AdminsService: acceso de la cuenta', () => {
  it('crea como Admisión por defecto y como Administrador solo con gestionar_permisos', async () => {
    const { servicio, prisma } = crear();
    await servicio.create(alta, sinPermiso);
    expect(prisma.usuario.create.mock.calls[0][0].data.roles).toEqual({ create: { rol: { connect: { clave: 'ADMISION' } } } });

    for (const actor of [sinPermiso, delegado]) {
      await expect(servicio.create({ ...alta, rolAcceso: 'ADMIN' }, actor)).rejects.toBeInstanceOf(ForbiddenException);
    }
    expect(prisma.usuario.create).toHaveBeenCalledTimes(1);

    await expect(servicio.create({ ...alta, rolAcceso: 'ADMIN' }, total)).resolves.toMatchObject({ acceso: 'ADMIN' });
    expect(prisma.usuario.create.mock.calls[1][0].data.roles).toEqual({ create: { rol: { connect: { clave: 'ADMIN' } } } });
  });

  it('sustituye los roles al cambiar el acceso y lo deja en la auditoría', async () => {
    const { servicio, tx, auditoria } = crear();
    await servicio.update('a1', { rolAcceso: 'ADMIN' }, total);
    expect(tx.usuario.update).toHaveBeenCalledWith({
      where: { id: 'a1' }, data: { roles: { deleteMany: {}, create: { rol: { connect: { clave: 'ADMIN' } } } } },
    });
    expect(auditoria.registrar).toHaveBeenCalledWith(expect.objectContaining({
      accion: 'CAMBIAR_ACCESO_ADMIN', antes: { acceso: 'ADMISION' }, despues: { acceso: 'ADMIN' },
    }), tx);
  });

  it('no toca los roles si el acceso enviado es el que ya tiene', async () => {
    const { servicio, tx } = crear();
    await servicio.update('a1', { rolAcceso: 'ADMISION' }, sinPermiso);
    expect(tx.usuario.update).not.toHaveBeenCalled();
  });

  it('rechaza el cambio sin permiso, sobre la cuenta propia y sobre la principal', async () => {
    const casos = [
      { entorno: crear(), actor: sinPermiso },
      { entorno: crear(), actor: delegado },
      { entorno: crear(), actor: { ...total, sub: 'a1' } },
      { entorno: crear({ rolBase: 'ADMISION_PRINCIPAL' }), actor: total },
    ];
    for (const { entorno, actor } of casos) {
      await expect(entorno.servicio.update('a1', { rolAcceso: 'ADMIN' }, actor)).rejects.toBeInstanceOf(ForbiddenException);
      expect(entorno.prisma.$transaction).not.toHaveBeenCalled();
    }
  });

  it('solo quien tiene acceso total modifica o elimina una cuenta con acceso total', async () => {
    const { servicio, prisma } = crear({ roles: [rol('ADMIN')] });
    await expect(servicio.update('a1', { email: 'tomada@example.test' }, sinPermiso)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(servicio.remove('a1', sinPermiso)).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.usuario.delete).not.toHaveBeenCalled();
    await servicio.remove('a1', total);
    expect(prisma.usuario.delete).toHaveBeenCalled();
  });

  it('distingue Admisión, Administrador, principal y combinaciones propias', () => {
    expect(accesoDe({ rol: 'ADMISION', roles: [rol('ADMISION')] })).toBe('ADMISION');
    expect(accesoDe({ rol: 'ADMISION', roles: [rol('ADMIN')] })).toBe('ADMIN');
    expect(accesoDe({ rol: 'ADMISION_PRINCIPAL', roles: [] })).toBe('PRINCIPAL');
    expect(accesoDe({ rol: 'ADMISION', roles: [rol('ADMISION'), rol('MIGRADO_x', true)] })).toBe('PERSONALIZADO');
    expect(accesoDe({ rol: 'ADMISION', roles: [] })).toBe('PERSONALIZADO');
    expect(bloqueoDeAcceso(total)).toBeNull();
    expect(bloqueoDeAcceso(sinPermiso)).toMatch(/gestiona los permisos/);
  });
});

describe('cuerpos de las cuentas de administración', () => {
  const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
  const validar = (metatype: Type<unknown>, cuerpo: unknown) => pipe.transform(cuerpo, { type: 'body', metatype });

  it('acepta solo los roles elegibles, al crear y al editar', async () => {
    await expect(validar(CreateAdminDto, { ...alta, rolAcceso: 'ADMIN' })).resolves.toMatchObject({ rolAcceso: 'ADMIN' });
    await expect(validar(UpdateAdminDto, { rolAcceso: 'ADMISION' })).resolves.toMatchObject({ rolAcceso: 'ADMISION' });
    for (const rolAcceso of ['ADMISION_PRINCIPAL', 'AUDITOR']) {
      await expect(validar(CreateAdminDto, { ...alta, rolAcceso })).rejects.toBeInstanceOf(BadRequestException);
      await expect(validar(UpdateAdminDto, { rolAcceso })).rejects.toBeInstanceOf(BadRequestException);
    }
  });
});

it('el módulo resuelve las dependencias de sus servicios', async () => {
  const modulo = await Test.createTestingModule({ imports: [PrismaModule, AuditoriaModule, AdminsModule] })
    .overrideProvider(PrismaService).useValue({})
    .compile();
  expect(modulo.get(AccesoCuentaService)).toBeDefined();
  await modulo.close();
});
