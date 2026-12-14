import 'dotenv/config';
import { ConflictException } from '@nestjs/common';
import { existsSync } from 'node:fs';
import * as path from 'path';
import { PrismaService } from '../common/prisma.service';
import { rutaPdfConsulta } from '../common/utils/deposito-hce';
import { cargarDocumentoFirmado, CIERRE_HC, DEVOLUCION_RESULTADOS } from '../modules/hce/hce-documento-firmado';
import {
  buildDevolucionOptometriaPdf,
  buildHistoriaClinicaOptometriaPdf,
} from '../modules/hce/optometry-pdf.builder';
import { esOptometria } from '../modules/hce/optometry-pdf.utils';

/**
 * Recupera los documentos faltantes de consultas de Optometría firmadas.
 * Conserva los PDF ya emitidos.
 *
 * Uso:
 *   npm run regenerate:optometry-pdfs
 *   npm run regenerate:optometry-pdfs -- <consultaId>
 */
async function main() {
  const consultaId = process.argv[2]?.trim();
  const prisma = new PrismaService();

  try {
    const consultas = await prisma.consultaHCE.findMany({
      where: {
        firmada: true,
        ...(consultaId ? { id: consultaId } : {}),
      },
      select: { id: true, archivoPdfUrl: true, especialista: { select: { especialidad: true } } },
      orderBy: { createdAt: 'asc' },
    });

    const optometrias = consultas.filter((consulta) =>
      esOptometria(consulta.especialista?.especialidad),
    );

    if (!optometrias.length) {
      console.log('No se encontraron consultas de Optometría firmadas.');
      return;
    }

    let generados = 0;
    let requierenRespaldo = 0;

    for (const consulta of optometrias) {
      const hcPath = rutaPdfConsulta(consulta.id);
      if (!existsSync(consulta.archivoPdfUrl ?? hcPath) && !existsSync(hcPath)) {
        try {
          const datos = await cargarDocumentoFirmado(prisma, consulta.id, CIERRE_HC);
          await buildHistoriaClinicaOptometriaPdf({ consulta: datos }, hcPath);
          generados++;
        } catch (error) {
          if (!(error instanceof ConflictException)) throw error;
          requierenRespaldo++;
        }
      }
      const devolucionPath = path.join(path.dirname(hcPath), `devolucion-${consulta.id}.pdf`);
      if (existsSync(devolucionPath)) continue;
      const firma = await prisma.firma.findFirst({
        where: { consultaId: consulta.id, tipo: DEVOLUCION_RESULTADOS },
      });
      if (firma) {
        try {
          const datos = await cargarDocumentoFirmado(prisma, consulta.id, DEVOLUCION_RESULTADOS);
          if (!datos.optometriaInforme) continue;
          await buildDevolucionOptometriaPdf({ consulta: datos, hashDocumento: firma.hashDocumento }, devolucionPath);
          generados++;
        } catch (error) {
          if (!(error instanceof ConflictException)) throw error;
          requierenRespaldo++;
        }
      }
    }

    console.log(`PDF faltantes recuperados: ${generados}`);
    if (requierenRespaldo) {
      console.warn(`Documentos cuyo original debe recuperarse del respaldo: ${requierenRespaldo}`);
      process.exitCode = 1;
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error('Error regenerando PDFs de Optometría:', error);
  process.exitCode = 1;
});
