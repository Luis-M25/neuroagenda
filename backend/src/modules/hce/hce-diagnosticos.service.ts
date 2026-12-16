import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import type { PrismaService } from '../../common/prisma.service';
import type { AddDiagnosticoDto } from './dto/hce.dto';
import { bloquearConsultaEditable } from './hce-access.policy';

export class HceDiagnosticosService {
  constructor(private readonly prisma: PrismaService) {}

  async agregar(consultaId: string, dto: AddDiagnosticoDto, usuarioId: string, rol: string) {
    const codigo = (dto.codigo || dto.codigoCIE10 || '').trim();
    if (!codigo) throw new BadRequestException('Debe indicar el código del diagnóstico');

    return this.prisma.$transaction(async (tx) => {
      await this.bloquearComoTitular(tx, consultaId, usuarioId, rol);
      return tx.diagnostico.create({
        data: {
          consultaId,
          codigoCIE10: codigo,
          codigo,
          descripcion: dto.descripcion,
          tipo: dto.tipo,
          esPrincipal: dto.esPrincipal,
          orden: dto.orden,
          sistema: dto.sistema || 'CIE10',
          estado: dto.estado || 'DEFINITIVO',
          observacion: dto.observacion,
        },
      });
    });
  }

  confirmar(id: string, usuarioId: string, rol: string) {
    return this.editar(id, usuarioId, rol, (tx) => tx.diagnostico.update({
      where: { id },
      data: { estado: 'DEFINITIVO', confirmadoPorId: usuarioId, confirmadoEn: new Date() },
    }));
  }

  async eliminar(id: string, usuarioId: string, rol: string) {
    await this.editar(id, usuarioId, rol, (tx) => tx.diagnostico.delete({ where: { id } }));
  }

  private editar<T>(id: string, usuarioId: string, rol: string, escribir: (tx: Prisma.TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(async (tx) => {
      const diagnostico = await tx.diagnostico.findUnique({ where: { id }, select: { consultaId: true } });
      if (!diagnostico) throw new NotFoundException('Diagnóstico no encontrado');
      await this.bloquearComoTitular(tx, diagnostico.consultaId, usuarioId, rol);
      return escribir(tx);
    });
  }

  private async bloquearComoTitular(tx: Prisma.TransactionClient, consultaId: string, usuarioId: string, rol: string) {
    if (!usuarioId || rol !== 'ESPECIALISTA') {
      throw new ForbiddenException('Solo el especialista titular puede editar los diagnósticos');
    }
    const consulta = await tx.consultaHCE.findUnique({
      where: { id: consultaId },
      select: { especialista: { select: { usuarioId: true } } },
    });
    if (!consulta) throw new NotFoundException('Consulta no encontrada');
    if (consulta.especialista.usuarioId !== usuarioId) {
      throw new ForbiddenException('Solo el especialista titular puede editar los diagnósticos');
    }
    await bloquearConsultaEditable(tx, consultaId);
  }
}
