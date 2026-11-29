import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { PrismaService } from '../../common/prisma.service';
import { assertPuedeVerPaciente } from './hce-access.policy';

@Injectable()
export class HcePatientGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const path: unknown = Reflect.getMetadata(PATH_METADATA, context.getHandler());
    if (typeof path !== 'string' || !path.startsWith('paciente/:id/')) return true;

    const { params, user, method } = context.switchToHttp().getRequest();
    if (!user?.sub || !user.rol || !params.id) throw new ForbiddenException('No autorizado');
    const seccion = path.slice('paciente/:id/'.length);
    const historialFiltrado = method === 'GET' && seccion === 'historial';
    const enfermeria = ['vacunas', 'signo-vital'].includes(seccion);
    if (!historialFiltrado && (user.rol === 'ADMISION' || (user.rol === 'ENFERMERO' && !enfermeria))) {
      throw new ForbiddenException('No autorizado para esta sección clínica');
    }
    if (!historialFiltrado) await assertPuedeVerPaciente(this.prisma, params.id, user.sub, user.rol);
    return true;
  }
}
