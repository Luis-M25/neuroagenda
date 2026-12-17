import { Controller, Get, Logger, Patch, Post, type CallHandler, type ExecutionContext } from '@nestjs/common';
import { defer, firstValueFrom } from 'rxjs';
import type { PrismaService } from '../../common/prisma.service';
import { AuditoriaInterceptor } from './auditoria.interceptor';
import { AuditoriaService } from './auditoria.service';
import { RegistroPeticionService } from './registro-peticion.service';

@Controller('auth')
class Cuenta {
  @Patch('change-password') cambiar() { return true; }
  @Post('login') entrar() { return true; }
  @Get('profile') perfil() { return true; }
}

@Controller('sedes')
class Sedes {
  @Patch(':id') editar() { return true; }
}

type Datos = Record<string, any>;

function preparar({ fallaAlGuardar = false } = {}) {
  const filas: Datos[] = [];
  const sede = { id: 'sede-1', nombre: 'Matriz', activo: true };
  const prisma = {
    sede: { findFirst: jest.fn(async () => ({ ...sede })) },
    usuario: { findFirst: jest.fn(async () => null) },
    auditoria: {
      create: jest.fn(async ({ data }: { data: Datos }) => {
        if (fallaAlGuardar) throw new Error('base caída: dato-sensible');
        filas.push({ id: data.id ?? `fila-${filas.length}`, ...data });
        return data;
      }),
      findMany: jest.fn(async ({ where }: Datos) => filas.filter((fila) => where.id.in.includes(fila.id))),
      update: jest.fn(async ({ where, data }: Datos) => Object.assign(filas.find((fila) => fila.id === where.id)!, data)),
    },
  };
  const cliente = prisma as unknown as PrismaService;
  const interceptor = new AuditoriaInterceptor(new RegistroPeticionService(cliente));
  return { filas, sede, interceptor, auditoria: new AuditoriaService(cliente) };
}

function llamar(
  interceptor: AuditoriaInterceptor, controlador: any, metodo: string, peticion: Datos, manejar: () => unknown = () => ({ ok: true }),
) {
  const context = {
    getType: () => 'http',
    getClass: () => controlador,
    getHandler: () => controlador.prototype[metodo],
    switchToHttp: () => ({ getRequest: () => ({ params: {}, headers: {}, ip: '127.0.0.1', ...peticion }) }),
  } as unknown as ExecutionContext;
  const next: CallHandler = { handle: () => defer(async () => manejar()) };
  return firstValueFrom(interceptor.intercept(context, next));
}

const user = { sub: 'actor-1', email: 'actor@example.test', rol: 'ESPECIALISTA', roles: ['ESPECIALISTA'] };

describe('AuditoriaInterceptor', () => {
  it('registra un cambio de contraseña sin guardar contraseñas, hashes ni tokens', async () => {
    const { filas, interceptor } = preparar();
    const body = { currentPassword: 'Anterior-Secreta1!', newPassword: 'Nueva-Secreta1!', token: 'token-secreto', passwordHash: '$2b$10$hash' };

    await llamar(interceptor, Cuenta, 'cambiar', { user, body });

    expect(filas).toEqual([expect.objectContaining({
      usuarioId: 'actor-1', accion: 'CAMBIAR_CONTRASENA', entidad: 'Usuario', entidadId: 'actor-1', antes: null, despues: null,
    })]);
    expect(JSON.parse(filas[0].detalle)).toEqual({ actor: { correo: 'actor@example.test', rol: 'ESPECIALISTA' } });
    expect(JSON.stringify(filas)).not.toMatch(/Secreta|token-secreto|\$2b\$/);
  });

  it('completa con antes y después lo que registró el servicio, sin duplicarlo', async () => {
    const { filas, sede, interceptor, auditoria } = preparar();

    await llamar(interceptor, Sedes, 'editar', { user, params: { id: 'sede-1' }, body: { nombre: 'Norte' } }, async () => {
      sede.nombre = 'Norte';
      await auditoria.registrar({ usuarioId: 'actor-1', accion: 'EDITAR_SEDE', entidad: 'Sede', entidadId: 'sede-1' });
    });

    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ accion: 'EDITAR_SEDE' });
    expect(JSON.parse(filas[0].antes)).toEqual({ nombre: 'Matriz' });
    expect(JSON.parse(filas[0].despues)).toEqual({ nombre: 'Norte' });
  });

  it('registra con motivo, campos y antes/después cuando ningún servicio lo hace', async () => {
    const { filas, sede, interceptor } = preparar();

    await llamar(interceptor, Sedes, 'editar', { user, params: { id: 'sede-1' }, body: { activo: false, motivo: 'Cierre' } },
      () => { sede.activo = false; });

    expect(filas).toEqual([expect.objectContaining({ accion: 'ACTUALIZAR_SEDE', entidadId: 'sede-1', motivo: 'Cierre' })]);
    expect(JSON.parse(filas[0].detalle)).toMatchObject({ campos: ['activo'] });
    expect(JSON.parse(filas[0].antes)).toEqual({ activo: true });
    expect(JSON.parse(filas[0].despues)).toEqual({ activo: false });
  });

  it('no registra lecturas, peticiones sin usuario, rutas excluidas ni operaciones que fallan', async () => {
    const { filas, interceptor } = preparar();

    await llamar(interceptor, Cuenta, 'perfil', { user });
    await llamar(interceptor, Cuenta, 'entrar', { user });
    await llamar(interceptor, Cuenta, 'cambiar', {});
    await expect(llamar(interceptor, Cuenta, 'cambiar', { user }, () => { throw new Error('rechazada'); })).rejects.toThrow('rechazada');

    expect(filas).toEqual([]);
  });

  it('si no puede registrar, la operación responde y queda un aviso sin datos de la petición', async () => {
    const aviso = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});
    const { interceptor } = preparar({ fallaAlGuardar: true });

    await expect(llamar(interceptor, Cuenta, 'cambiar', { user, body: {} })).resolves.toEqual({ ok: true });

    expect(aviso).toHaveBeenCalledWith(expect.stringContaining('PATCH auth/change-password'));
    expect(JSON.stringify(aviso.mock.calls)).not.toContain('dato-sensible');
    aviso.mockRestore();
  });
});
