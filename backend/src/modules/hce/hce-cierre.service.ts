import { BadRequestException, ConflictException } from '@nestjs/common';
import * as fs from 'fs';
import type { PrismaService } from '../../common/prisma.service';

interface CerrarParams {
  consultaId: string;
  usuarioId: string;
  hashDocumento: string;
  version: Date;
  hashDevolucion?: string;
}

export class HceCierreService {
  constructor(private prisma: PrismaService) {}

  async cerrar(params: CerrarParams): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const cerrada = await tx.consultaHCE.updateMany({
        where: { id: params.consultaId, firmada: false, updatedAt: params.version },
        data: { firmada: true, firmadaEn: new Date() },
      });
      if (cerrada.count === 0) {
        throw new ConflictException({ code: 'HC_CAMBIO_CONCURRENTE', message: 'La consulta se cerró o cambió. Recárgala antes de firmar.' });
      }

      await tx.firma.create({
        data: {
          consultaId: params.consultaId,
          usuarioId: params.usuarioId,
          tipo: 'CIERRE_HC',
          hashDocumento: params.hashDocumento,
          algoritmoHash: 'sha256',
        },
      });

      if (params.hashDevolucion) {
        const existente = await tx.firma.findFirst({
          where: { consultaId: params.consultaId, tipo: 'DEVOLUCION_RESULTADOS' },
          select: { id: true },
        });
        if (!existente) {
          await tx.firma.create({
            data: {
              consultaId: params.consultaId,
              usuarioId: params.usuarioId,
              tipo: 'DEVOLUCION_RESULTADOS',
              hashDocumento: params.hashDevolucion,
              algoritmoHash: 'sha256',
            },
          });
        }
      }
    });
  }

  async registrarPdf(consultaId: string, archivoPdfUrl: string): Promise<void> {
    await this.prisma.consultaHCE.update({
      where: { id: consultaId },
      data: { archivoPdfUrl },
    });
  }

  async estado(consultaId: string): Promise<{ firmada: boolean; pdfPendiente: boolean }> {
    const consulta = await this.prisma.consultaHCE.findUnique({
      where: { id: consultaId },
      select: { firmada: true, archivoPdfUrl: true },
    });
    if (!consulta) throw new BadRequestException('Consulta no encontrada');
    const pdfPendiente = consulta.firmada && (!consulta.archivoPdfUrl || !fs.existsSync(consulta.archivoPdfUrl));
    return { firmada: consulta.firmada, pdfPendiente };
  }
}
