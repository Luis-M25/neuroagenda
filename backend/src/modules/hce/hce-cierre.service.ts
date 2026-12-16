import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import * as fs from 'fs';
import type { PrismaService } from '../../common/prisma.service';
import { rutaPdfConsulta } from '../../common/utils/deposito-hce';
import { esConflictoDeEscritura } from '../../common/errores-prisma';
import { capturarDocumentoFirmado, CIERRE_HC, DEVOLUCION_RESULTADOS } from './hce-documento-firmado';

interface CerrarParams {
  consultaId: string;
  usuarioId: string;
  version: Date;
}

export class HceCierreService {
  constructor(private prisma: PrismaService) {}

  async cerrar({ consultaId, usuarioId, version }: CerrarParams) {
    const cambioConcurrente = () => new ConflictException({
      code: 'HC_CAMBIO_CONCURRENTE', message: 'La consulta se cerró o cambió. Recárgala antes de firmar.',
    });
    try {
      return await this.prisma.$transaction(async (tx) => {
        const fechaFirma = new Date();
        const cerrada = await tx.consultaHCE.updateMany({
          where: { id: consultaId, firmada: false, updatedAt: version },
          data: { firmada: true, firmadaEn: fechaFirma },
        });
        if (!cerrada.count) throw cambioConcurrente();

        const { hashDocumento, hashDevolucion } = await capturarDocumentoFirmado(this.prisma, tx, consultaId, usuarioId);
        const datos = { consultaId, usuarioId, fechaFirma, algoritmoHash: 'sha256' };
        await tx.firma.create({ data: { ...datos, tipo: CIERRE_HC, hashDocumento } });
        if (hashDevolucion) {
          await tx.firma.create({ data: { ...datos, tipo: DEVOLUCION_RESULTADOS, hashDocumento: hashDevolucion } });
        }
        return { hashDevolucion };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    } catch (error) {
      if (esConflictoDeEscritura(error)) {
        throw cambioConcurrente();
      }
      throw error;
    }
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
    const pdfDisponible = [consulta.archivoPdfUrl, rutaPdfConsulta(consultaId)].some((ruta) => ruta && fs.existsSync(ruta));
    const pdfPendiente = consulta.firmada && !pdfDisponible;
    return { firmada: consulta.firmada, pdfPendiente };
  }
}
