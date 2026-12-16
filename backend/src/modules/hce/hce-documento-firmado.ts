import { ConflictException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import type { PrismaService } from '../../common/prisma.service';
import { ModulosFuncionalesUnificadosService } from './modulos-funcionales-unificados.service';
import { optometriaConsultaInclude } from './historia-clinica-pdf.datos';
import { buscarVersionFirmada, faltaPdfOriginal, guardarVersionFirmada, hashDocumento as sha256 } from './documento-firmado.version';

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

export async function capturarDocumentoFirmado(prisma: PrismaService, tx: Prisma.TransactionClient, consultaId: string, usuarioId: string) {
  const { firmas, ...consulta } = await cargarDatosPdf(prisma, tx, consultaId, CIERRE_HC);
  const snapshot = JSON.stringify(consulta);
  const hashDocumento = sha256(snapshot);
  const hashDevolucion = consulta.optometriaInforme
    ? sha256(`${DEVOLUCION_RESULTADOS}:${hashDocumento}`)
    : undefined;
  await guardarVersionFirmada(tx, consultaId, usuarioId, CIERRE_HC, snapshot);
  return { hashDocumento, hashDevolucion };
}

export async function cargarDocumentoFirmado(prisma: PrismaService, consultaId: string, tipo: TipoDocumento) {
  const version = await buscarVersionFirmada(prisma, consultaId, CIERRE_HC);
  if (!version) throw faltaPdfOriginal();

  const hashCierre = sha256(version.snapshot);
  const hashEsperado = tipo === CIERRE_HC ? hashCierre : sha256(`${tipo}:${hashCierre}`);
  const firma = await prisma.firma.findFirst({ where: { consultaId, tipo }, orderBy: { fechaFirma: 'desc' } });
  if (!firma || firma.hashDocumento !== hashEsperado) {
    throw new ConflictException('La copia del documento no coincide con la firma registrada');
  }
  return { ...JSON.parse(version.snapshot) as DatosPdf, firmas: [firma] };
}
