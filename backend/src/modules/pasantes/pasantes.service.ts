import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { validateCedulaEcuador } from '../../common/utils/cedula-ec.utils';
import type { CreatePasanteDto, UpdatePasanteDto } from './dto/pasante.dto';

@Injectable()
export class PasantesService {
  constructor(private prisma: PrismaService) {}

  /** Un especialista solo gestiona sus propios pasantes; admisión gestiona los de todos. */
  private async asegurarAcceso(especialistaId: string, userId: string, userRol: string) {
    if (userRol !== 'ESPECIALISTA') return;
    const esp = await this.prisma.especialista.findUnique({ where: { usuarioId: userId } });
    if (!esp || esp.id !== especialistaId) throw new ForbiddenException('No autorizado');
  }

  private normalizarIdentificacion(tipo: string, numero: string) {
    const valor = numero.trim().toUpperCase();
    if (tipo === 'CEDULA') {
      const { valid, message } = validateCedulaEcuador(valor);
      if (!valid) throw new BadRequestException({ message, field: 'numeroIdentificacion' });
    }
    return valor;
  }

  async findAll(especialistaId: string, userId: string, userRol: string) {
    await this.asegurarAcceso(especialistaId, userId, userRol);
    return this.prisma.pasante.findMany({
      where: { especialistaId, activo: true },
      orderBy: [{ apellidos: 'asc' }, { nombres: 'asc' }],
      select: { id: true, nombres: true, apellidos: true, tipoIdentificacion: true, numeroIdentificacion: true },
    });
  }

  async create(especialistaId: string, dto: CreatePasanteDto, userId: string, userRol: string) {
    await this.asegurarAcceso(especialistaId, userId, userRol);
    return this.prisma.pasante.create({
      data: {
        especialistaId,
        nombres: dto.nombres.trim(),
        apellidos: dto.apellidos.trim(),
        tipoIdentificacion: dto.tipoIdentificacion,
        numeroIdentificacion: this.normalizarIdentificacion(dto.tipoIdentificacion, dto.numeroIdentificacion),
      },
    });
  }

  async update(id: string, dto: UpdatePasanteDto, userId: string, userRol: string) {
    const pasante = await this.prisma.pasante.findUnique({ where: { id } });
    if (!pasante) throw new NotFoundException('Pasante no encontrado');
    await this.asegurarAcceso(pasante.especialistaId, userId, userRol);

    const tipo = dto.tipoIdentificacion ?? pasante.tipoIdentificacion;
    const numero = dto.numeroIdentificacion ?? (dto.tipoIdentificacion ? pasante.numeroIdentificacion : undefined);
    return this.prisma.pasante.update({
      where: { id },
      data: {
        nombres: dto.nombres?.trim(),
        apellidos: dto.apellidos?.trim(),
        tipoIdentificacion: dto.tipoIdentificacion,
        numeroIdentificacion: numero === undefined ? undefined : this.normalizarIdentificacion(tipo, numero),
        activo: dto.activo,
      },
    });
  }

  async remove(id: string, userId: string, userRol: string) {
    const pasante = await this.prisma.pasante.findUnique({ where: { id } });
    if (!pasante) throw new NotFoundException('Pasante no encontrado');
    await this.asegurarAcceso(pasante.especialistaId, userId, userRol);
    return this.prisma.pasante.update({ where: { id }, data: { activo: false } });
  }
}
