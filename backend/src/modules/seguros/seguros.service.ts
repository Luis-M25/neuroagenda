import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import type { CreateSeguroDto, UpdateSeguroDto } from './dto/seguro.dto';

@Injectable()
export class SegurosService {
  constructor(private prisma: PrismaService) {}

  findAll() {
    return this.prisma.seguro.findMany({ where: { activo: true } });
  }

  create(dto: CreateSeguroDto) {
    return this.prisma.seguro.create({ data: dto });
  }

  update(id: string, dto: UpdateSeguroDto) {
    return this.prisma.seguro.update({ where: { id }, data: dto });
  }

  remove(id: string) {
    return this.prisma.seguro.update({ where: { id }, data: { activo: false } });
  }
}
