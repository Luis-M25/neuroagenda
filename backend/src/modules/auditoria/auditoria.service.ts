import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { prepararRegistro } from './contexto-auditoria';

@Injectable()
export class AuditoriaService {
  constructor(private prisma: PrismaService) {}

  async registrar(params: {
    usuarioId: string;
    accion: string;
    entidad: string;
    entidadId?: string;
    detalle?: any;
    motivo?: string;
    ipAddress?: string;
    userAgent?: string;
    antes?: any;
    despues?: any;
  }, client: Pick<Prisma.TransactionClient, 'auditoria'> = this.prisma) {
    return client.auditoria.create({
      data: prepararRegistro({
        usuarioId: params.usuarioId === 'SISTEMA' ? null : params.usuarioId,
        accion: params.accion,
        entidad: params.entidad,
        entidadId: params.entidadId,
        detalle: params.detalle ? JSON.stringify(params.detalle) : null,
        motivo: params.motivo,
        antes: params.antes ? JSON.stringify(params.antes) : null,
        despues: params.despues ? JSON.stringify(params.despues) : null,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      }),
    });
  }
}
