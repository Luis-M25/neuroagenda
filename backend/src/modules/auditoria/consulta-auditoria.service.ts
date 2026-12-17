import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import type { ConsultarAuditoriaDto } from './dto/consultar-auditoria.dto';
import { filtroAuditoria } from './filtro-auditoria';
import { leerRegistro, sobreRegistro } from './historial-registro';
import { datosVisibles, presentar, type Actor, type FilaConAutor } from './presentar-auditoria';
import { resolverSujetos } from './sujetos-auditoria';

const nombres = { select: { nombres: true, apellidos: true } } as const;
const autor = {
  usuario: { select: { email: true, rol: true, nombres: true, apellidos: true, especialista: nombres, administracion: nombres } },
} as const;

@Injectable()
export class ConsultaAuditoriaService {
  constructor(private readonly prisma: PrismaService) {}

  async listar(filtros: ConsultarAuditoriaDto, lector: Actor) {
    const where = await filtroAuditoria(this.prisma, filtros);
    const pagina = filtros.pagina ?? 1;
    const limite = filtros.limite ?? 50;
    const [total, filas] = await Promise.all([
      this.prisma.auditoria.count({ where }),
      this.prisma.auditoria.findMany({
        where, include: autor,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (pagina - 1) * limite,
        take: limite,
      }),
    ]);
    return { total, pagina, limite, items: await this.presentarFilas(filas, lector) };
  }

  async registro(entidad: string, id: string, lector: Actor) {
    if (!/^[\w.-]{1,80}$/.test(id)) throw new BadRequestException('Identificador no válido');
    const registro = await leerRegistro(this.prisma, entidad, id);
    if (!registro) throw new NotFoundException('Tipo de registro desconocido');
    const filas = await this.prisma.auditoria.findMany({
      where: sobreRegistro(entidad, registro.ids), include: autor,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }], take: 1000,
    });
    return {
      datos: datosVisibles(entidad, registro.datos, lector),
      eventos: await this.presentarFilas(filas, lector),
    };
  }

  private async presentarFilas(filas: FilaConAutor[], lector: Actor) {
    const sujetos = await resolverSujetos(this.prisma, filas);
    return filas.map((fila, i) => presentar(fila, sujetos[i], lector));
  }

  /** Tipos de acción que existen en el registro, para el filtro. */
  async acciones() {
    const filas = await this.prisma.auditoria.findMany({ distinct: ['accion'], select: { accion: true }, orderBy: { accion: 'asc' } });
    return filas.map(({ accion }) => accion);
  }
}
