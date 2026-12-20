import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../../common/prisma.service';
import { PermisosService } from '../../permisos/permisos.service';
import { usuarioDeSesion, type TokenDeCuenta } from '../sesiones-cuenta';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private prisma: PrismaService,
    private permisosService: PermisosService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET!,
    });
  }

  async validate(payload: TokenDeCuenta) {
    const user = await usuarioDeSesion(this.prisma, payload);

    const { roles, permisos } = await this.permisosService.efectivos(user.id);

    return {
      sub: user.id,
      email: user.email,
      rol: user.rol,
      roles,
      permisos,
    };
  }
}
