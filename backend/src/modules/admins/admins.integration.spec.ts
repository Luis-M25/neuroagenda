import { randomInt, randomUUID } from 'node:crypto';
import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { PermisosService } from '../permisos/permisos.service';
import type { Actor } from './acceso-cuenta';
import { AccesoCuentaService } from './acceso-cuenta.service';
import { AdminsService } from './admins.service';

jest.setTimeout(30000);

describe('Cuentas de administración y admisión (integración — TEST_DATABASE_URL)', () => {
  let prisma: PrismaService;
  let admins: AdminsService;
  let acceso: AccesoCuentaService;
  let permisos: PermisosService;
  let actor: Actor;
  const ids: string[] = [];

  const pasaporte = () => `T${randomInt(10_000_000, 99_999_999)}`;
  const alta = (numeroIdentificacion: string) => ({
    email: `admins-${randomUUID().slice(0, 8)}@example.test`, password: 'Ficticia1!',
    nombres: 'Cuenta', apellidos: 'Ficticia', tipoIdentificacion: 'PASAPORTE', numeroIdentificacion, telefono: '0990000000',
  });

  async function crear(numero = pasaporte()) {
    const cuenta = await admins.create(alta(numero), actor);
    ids.push(cuenta.id);
    return cuenta;
  }

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    permisos = new PermisosService(prisma, new AuditoriaService(prisma));
    admins = new AdminsService(prisma, new AuditoriaService(prisma));
    acceso = new AccesoCuentaService(prisma, permisos);
    const jefe = await prisma.usuario.create({
      data: { email: `jefe-${randomUUID().slice(0, 8)}@example.test`, passwordHash: 'x', rol: 'ADMISION_PRINCIPAL' },
    });
    ids.push(jefe.id);
    actor = { sub: jefe.id, ...(await permisos.efectivos(jefe.id)) };
  });

  afterAll(async () => {
    try {
      await prisma.auditoria.deleteMany({ where: { OR: [{ usuarioId: { in: ids } }, { entidadId: { in: ids } }] } });
      await prisma.usuario.deleteMany({ where: { id: { in: [...ids].reverse() } } });
    } finally {
      await prisma.$disconnect();
    }
  });

  it('guarda la nueva identificación y rechaza la de otra cuenta', async () => {
    const ocupada = pasaporte();
    await crear(ocupada);
    const cuenta = await crear();
    const nueva = pasaporte();

    const editada = await admins.update(cuenta.id, { numeroIdentificacion: nueva }, actor);
    expect(editada.administracion?.numeroIdentificacion).toBe(nueva);
    await expect(admins.update(cuenta.id, { numeroIdentificacion: ocupada.toLowerCase() }, actor))
      .rejects.toBeInstanceOf(ConflictException);
  });

  it('cambia el acceso y los permisos efectivos cambian con él', async () => {
    const cuenta = await crear();
    const deAdmision = (await permisos.efectivos(cuenta.id)).permisos;
    expect(deAdmision).not.toContain('gestionar_permisos');

    expect((await admins.update(cuenta.id, { rolAcceso: 'ADMIN' }, actor)).acceso).toBe('ADMIN');
    expect((await permisos.efectivos(cuenta.id)).permisos).toContain('gestionar_permisos');
    expect((await admins.findAll()).find(({ id }) => id === cuenta.id)?.acceso).toBe('ADMIN');

    await admins.update(cuenta.id, { rolAcceso: 'ADMISION' }, actor);
    expect((await permisos.efectivos(cuenta.id)).permisos.sort()).toEqual([...deAdmision].sort());
  });

  it('describe las opciones y la cuenta aunque esté desactivada', async () => {
    const cuenta = await crear();
    await prisma.usuario.update({ where: { id: cuenta.id }, data: { activo: false } });

    const respuesta = await acceso.consultar(actor, cuenta.id);
    expect(respuesta.bloqueo).toBeNull();
    expect(respuesta.opciones.map(({ clave }) => clave)).toEqual(['ADMISION', 'ADMIN']);
    expect(respuesta.actual?.acceso).toBe('ADMISION');
    expect(respuesta.actual?.permisos).toEqual(respuesta.opciones[0].permisos);
    expect(respuesta.opciones[1].permisos.length).toBeGreaterThan(respuesta.opciones[0].permisos.length);
  });
});
