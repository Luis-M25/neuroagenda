import { readFile, rm, writeFile } from 'node:fs/promises';
import { PDFDocument } from '@cantoo/pdf-lib';
import type { PrismaService } from '../../../common/prisma.service';
import { HceCertificadosService } from '../hce-certificados.service';
import { cargarDocumentoFirmado, CIERRE_HC } from '../hce-documento-firmado';
import { publicarPdfOriginal } from '../pdf-file';

export async function verificarCertificadoPdf(
  prisma: PrismaService, pacienteId: string, especialista: { id: string; usuarioId: string },
) {
  const servicio = new HceCertificadosService(prisma);
  const consulta = await prisma.consultaHCE.create({ data: { pacienteId, especialistaId: especialista.id, firmada: true } });
  let archivo: string | undefined;
  try {
    await expect(cargarDocumentoFirmado(prisma, consulta.id, CIERRE_HC)).rejects.toThrow(/PDF original/);
    const emitido = await servicio.emitir(consulta.id, {
      tipo: 'REPOSO', password: 'secreta', fechaInicio: '2026-12-13T23:00:00-05:00', fechaFin: '2026-12-14', diasReposo: 2,
      observaciones: 'Observación de prueba',
    }, especialista.usuarioId, 'ESPECIALISTA');
    if (!('id' in emitido) || !emitido.id || !emitido.archivoPdfUrl) throw new Error('No se emitió el certificado');
    archivo = emitido.archivoPdfUrl;
    const original = await readFile(archivo);
    await publicarPdfOriginal(archivo, (ruta) => writeFile(ruta, 'Este contenido no debe reemplazar el original'));
    expect(await readFile(archivo)).toEqual(original);
    await rm(archivo);
    await prisma.certificadoMedico.update({ where: { id: emitido.id }, data: { observaciones: 'Dato posterior ajeno a la firma' } });
    expect(await servicio.descargar(emitido.id)).toBe(archivo);
    const pdf = await PDFDocument.load(await readFile(archivo));
    expect(pdf.getKeywords()).toContain(emitido.hashDocumento);
    const copia = await prisma.consultaVersion.findFirstOrThrow({ where: { consultaId: consulta.id } });
    expect(JSON.parse(copia.snapshot)).toMatchObject({ observaciones: 'Observación de prueba' });
    expect(await prisma.firma.count({ where: { consultaId: consulta.id } })).toBe(1);
  } finally {
    if (archivo) await rm(archivo, { force: true });
    await prisma.certificadoMedico.deleteMany({ where: { consultaId: consulta.id } });
    await prisma.firma.deleteMany({ where: { consultaId: consulta.id } });
    await prisma.consultaVersion.deleteMany({ where: { consultaId: consulta.id } });
    await prisma.consultaHCE.delete({ where: { id: consulta.id } });
  }
}
