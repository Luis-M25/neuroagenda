import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { PrismaService } from '../../common/prisma.service';
import { assertPuedeDescargarConsulta, assertPuedeVerPaciente } from './hce-access.policy';
import { consultaPorRecurso } from './hce-consulta-por-recurso';

@Injectable()
export class HcePatientGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const path: unknown = Reflect.getMetadata(PATH_METADATA, context.getHandler());
    const { params, user, method, body } = context.switchToHttp().getRequest();
    if (typeof path !== 'string' || typeof params?.id !== 'string') return true;
    if (!user?.sub || !user.rol) throw new ForbiddenException('No autorizado');
    const lectura = method === 'GET' || method === 'HEAD';
    if (path.startsWith('consulta/:id') && !(path === 'consulta/:id' && lectura)) {
      return this.autorizarConsulta(params.id, user, lectura);
    }
    const referencia = consultaPorRecurso(this.prisma, path, params.id);
    if (referencia) {
      const recurso = await referencia;
      if (!recurso?.consultaId) throw new NotFoundException('Documento de la consulta no encontrado');
      return this.autorizarConsulta(recurso.consultaId, user, lectura);
    }
    if (!path.startsWith('paciente/:id/')) return true;
    const seccion = path.slice('paciente/:id/'.length);
    const historialFiltrado = lectura && seccion === 'historial';
    const enfermeria = ['vacunas', 'signo-vital'].includes(seccion);
    if (!historialFiltrado && (user.rol === 'ADMISION' || (user.rol === 'ENFERMERO' && !enfermeria))) {
      throw new ForbiddenException('No autorizado para esta sección clínica');
    }
    if (!historialFiltrado) await assertPuedeVerPaciente(this.prisma, params.id, user.sub, user.rol);
    if (seccion === 'signo-vital' && typeof body?.consultaId === 'string' && user.rol === 'ESPECIALISTA') {
      await assertPuedeDescargarConsulta(this.prisma, body.consultaId, user.sub, user.rol);
    }
    return true;
  }

  private async autorizarConsulta(consultaId: string, actor: { sub: string; rol: string }, lectura: boolean) {
    if (!lectura && actor.rol !== 'ESPECIALISTA') {
      throw new ForbiddenException('Solo el especialista titular puede modificar la consulta');
    }
    await assertPuedeDescargarConsulta(this.prisma, consultaId, actor.sub, actor.rol);
    return true;
  }
}
