import { Controller, Get, type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Throttle, ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { crearIdentificador, LIMITE_SIN_SESION, LIMITE_USUARIO, opcionesLimite } from './limite-solicitudes';

const SECRETO = 'secreto-de-prueba-limites';

@Controller('prueba')
class PruebaController {
  @Get()
  @Throttle({ default: { ttl: 60_000, limit: 2 } })
  responder() {
    return { ok: true };
  }
}

describe('límite de solicitudes', () => {
  const jwt = new JwtService({ secret: SECRETO });
  const token = (sub: string) => jwt.sign({ sub });

  it('cuenta por usuario con un token válido y por IP sin él', () => {
    const identificar = crearIdentificador(jwt);
    expect(identificar({ ip: '10.0.0.1', headers: { authorization: `Bearer ${token('u1')}` } }))
      .toEqual({ clave: 'usuario:u1', conSesion: true });
    expect(identificar({ ip: '10.0.0.1', headers: {} })).toEqual({ clave: 'ip:10.0.0.1', conSesion: false });
    expect(identificar({ ip: '10.0.0.1', headers: { authorization: 'Bearer basura' } }).clave).toBe('ip:10.0.0.1');
  });

  it('no deja cambiar de contador con un token firmado con otro secreto', () => {
    const falso = new JwtService({ secret: 'otro' }).sign({ sub: 'inventado' });
    const identificar = crearIdentificador(jwt);
    expect(identificar({ ip: '10.0.0.9', headers: { authorization: `Bearer ${falso}` } }).clave).toBe('ip:10.0.0.9');
  });

  it('da más margen a cada IP sin sesión que a cada usuario', () => {
    expect(LIMITE_SIN_SESION).toBeGreaterThan(LIMITE_USUARIO);
    const [throttler] = (opcionesLimite(jwt) as { throttlers: Array<{ limit: unknown }> }).throttlers;
    expect(typeof throttler.limit).toBe('function');
  });

  describe('con el guard real', () => {
    let app: INestApplication;
    let url: string;

    beforeAll(async () => {
      const modulo = await Test.createTestingModule({
        imports: [
          JwtModule.register({ secret: SECRETO }),
          ThrottlerModule.forRootAsync({
            imports: [JwtModule.register({ secret: SECRETO })],
            inject: [JwtService],
            useFactory: opcionesLimite,
          }),
        ],
        controllers: [PruebaController],
        providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
      }).compile();
      app = modulo.createNestApplication();
      await app.listen(0, '127.0.0.1');
      url = `${await app.getUrl()}/prueba`;
    });

    afterAll(() => app.close());

    const pedir = (sub?: string) => fetch(url, { headers: sub ? { authorization: `Bearer ${token(sub)}` } : {} })
      .then((r) => r.status);

    it('dos usuarios desde la misma IP no comparten el límite', async () => {
      expect([await pedir('ana'), await pedir('ana'), await pedir('ana')]).toEqual([200, 200, 429]);
      expect([await pedir('beto'), await pedir('beto')]).toEqual([200, 200]);
    });

    it('las solicitudes sin sesión se cuentan por IP', async () => {
      expect([await pedir(), await pedir(), await pedir()]).toEqual([200, 200, 429]);
    });
  });
});
