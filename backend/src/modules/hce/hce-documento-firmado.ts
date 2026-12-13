import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';
import type { PrismaService } from '../../common/prisma.service';
import { ModulosFuncionalesUnificadosService } from './modulos-funcionales-unificados.service';
import { optometriaConsultaInclude } from './historia-clinica-pdf.datos';

export const CIERRE_HC = 'CIERRE_HC';
export const DEVOLUCION_RESULTADOS = 'DEVOLUCION_RESULTADOS';
type TipoDocumento = typeof CIERRE_HC | typeof DEVOLUCION_RESULTADOS;

async function cargarDatosPdf(prisma: PrismaService, db: Prisma.TransactionClient, consultaId: string, tipo: TipoDocumento) {
  const consulta = await db.consultaHCE.findUnique({
    where: { id: consultaId },
    include: {
      ...optometriaConsultaInclude,
      firmas: { ...optometriaConsultaInclude.firmas, where: { tipo } },
    },
  });
  if (!consulta) throw new NotFoundException('Consulta no encontrada');
  const modulosFuncionales = await new ModulosFuncionalesUnificadosService(prisma)
    .cargarParaPdf(consulta.pacienteId, consulta.especialista.especialidad, db);
  return { ...consulta, modulosFuncionales };
}

type DatosPdf = Omit<Awaited<ReturnType<typeof cargarDatosPdf>>, 'firmas'>;

function sha256(documento: string) {
  return createHash('sha256').update(documento).digest('hex');
}

export async function capturarDocumentoFirmado(prisma: PrismaService, tx: Prisma.TransactionClient, consultaId: string, usuarioId: string) {
  const { firmas, ...consulta } = await cargarDatosPdf(prisma, tx, consultaId, CIERRE_HC);
  const snapshot = JSON.stringify(consulta);
  const hashDocumento = sha256(snapshot);
  const hashDevolucion = consulta.optometriaInforme
    ? sha256(`${DEVOLUCION_RESULTADOS}:${hashDocumento}`)
    : undefined;
  const ultima = await tx.consultaVersion.aggregate({ where: { consultaId }, _max: { version: true } });
  await tx.consultaVersion.create({
    data: { consultaId, usuarioId, version: (ultima._max.version ?? 0) + 1, snapshot, motivoCambio: CIERRE_HC },
  });
  return { hashDocumento, hashDevolucion };
}

export async function cargarDocumentoFirmado(prisma: PrismaService, consultaId: string, tipo: TipoDocumento) {
  const version = await prisma.consultaVersion.findFirst({
    where: { consultaId, motivoCambio: CIERRE_HC },
    orderBy: { version: 'desc' },
    select: { snapshot: true },
  });
  // Las firmas históricas ya emitidas no tienen una copia congelada en la base.
  if (!version) return cargarDatosPdf(prisma, prisma, consultaId, tipo);

  const hashCierre = sha256(version.snapshot);
  const hashEsperado = tipo === CIERRE_HC ? hashCierre : sha256(`${tipo}:${hashCierre}`);
  const firma = await prisma.firma.findFirst({ where: { consultaId, tipo }, orderBy: { fechaFirma: 'desc' } });
  if (!firma || firma.hashDocumento !== hashEsperado) {
    throw new ConflictException('La copia del documento no coincide con la firma registrada');
  }
  return { ...JSON.parse(version.snapshot) as DatosPdf, firmas: [firma] };
}
