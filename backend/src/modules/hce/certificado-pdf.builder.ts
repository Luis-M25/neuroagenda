import { attachInstitutionalPage, createPdf, drawInstitutionalPage } from './optometry-pdf.utils';
import { savePdf } from './pdf-file';

export interface CertificadoPdfDatos {
  certificadoId: string;
  consultaId: string;
  tipo: string;
  profesional: string;
  especialidad: string;
  codigoMsp: string | null;
  paciente: string;
  identificacion: string;
  fechaEmision: string;
  comparecencia: string;
  motivo: string | null;
  observaciones: string | null;
}

export function buildCertificadoPdf(datos: CertificadoPdfDatos, hash: string, outputPath: string) {
  const doc = createPdf({ margins: { top: 98, bottom: 78, left: 60, right: 60 } });
  doc.info.Keywords = `SHA-256:${hash}`;
  attachInstitutionalPage(doc);
  drawInstitutionalPage(doc);
  const titulo = datos.tipo === 'REPOSO' ? 'CERTIFICADO MÉDICO DE REPOSO' : 'CERTIFICADO MÉDICO DE ASISTENCIA';
  doc.font('Helvetica-Bold').fillColor('#1f4e79').fontSize(15).text(titulo, { align: 'center' });
  doc.moveDown(1.5);
  doc.font('Helvetica').fillColor('#111111').fontSize(11).text(
    `El suscrito, Dr./Dra. ${datos.profesional}, especialista en ${datos.especialidad}, `
    + `CERTIFICA que el/la paciente ${datos.paciente}, identificado(a) con cédula N.° ${datos.identificacion}, `
    + `${datos.comparecencia}${datos.motivo ? ` Motivo: ${datos.motivo}.` : ''}`,
    { align: 'justify', lineGap: 4 },
  );
  if (datos.observaciones) {
    doc.moveDown(1);
    doc.text(`Observaciones: ${datos.observaciones}`, { align: 'justify', lineGap: 3 });
  }
  doc.moveDown(2);
  doc.text(`Quito, ${datos.fechaEmision}`, { align: 'right' });
  doc.moveDown(2.5);
  doc.text('_________________________', { align: 'center' });
  doc.text(`Dr./Dra. ${datos.profesional}`, { align: 'center' });
  doc.fontSize(10).text(datos.especialidad, { align: 'center' });
  doc.fontSize(9).text(`MSP: ${datos.codigoMsp || '—'}`, { align: 'center' });
  doc.moveDown(1.5);
  doc.fontSize(8).fillColor('#666666').text(`Firma digital SHA-256: ${hash}`, { align: 'center' });
  return savePdf(doc, outputPath);
}
