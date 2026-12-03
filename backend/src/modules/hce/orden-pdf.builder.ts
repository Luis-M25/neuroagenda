import PDFDocument from 'pdfkit';
import {
  attachInstitutionalPage,
  createPdf,
  drawInstitutionalFooter,
  drawInstitutionalHeader,
  formatDateTime,
  humanizarEnum,
  nombreEspecialista,
  nombrePaciente,
  toText,
  valueOrDash,
} from './optometry-pdf.utils';

const LEFT = 52.8;
const WIDTH = 489.1;
const RULE = '#cbd5e1';
const MUTED = '#4b5563';

interface Fila {
  label: string;
  value: string;
}

function dibujarTitulo(doc: PDFKit.PDFDocument, numeroOrden: string): void {
  doc
    .font('Helvetica-Bold')
    .fontSize(15)
    .fillColor('#111111')
    .text('ORDEN MÉDICA', 0, 110, { width: 595.28, align: 'center' });
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(MUTED)
    .text(`N.° de orden: ${numeroOrden}`, 0, doc.y + 2, { width: 595.28, align: 'center' });
  doc.moveDown(1.4);
}

function dibujarBloque(doc: PDFKit.PDFDocument, titulo: string, filas: Fila[]): void {
  if (doc.y > 650) doc.addPage();
  doc
    .font('Helvetica-Bold')
    .fontSize(10)
    .fillColor('#1e3a5f')
    .text(titulo.toUpperCase(), LEFT, doc.y, { width: WIDTH });
  doc.moveTo(LEFT, doc.y + 3).lineTo(LEFT + WIDTH, doc.y + 3).strokeColor(RULE).stroke();
  doc.moveDown(0.6);

  for (const fila of filas) {
    const y = doc.y;
    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor(MUTED)
      .text(fila.label, LEFT, y, { width: 150 });
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#111111')
      .text(valueOrDash(fila.value), LEFT + 160, y, { width: WIDTH - 160 });
    doc.moveDown(0.35);
  }
  doc.moveDown(0.7);
}

function dibujarDetalle(doc: PDFKit.PDFDocument, descripcion: string): void {
  if (doc.y > 640) doc.addPage();
  doc
    .font('Helvetica-Bold')
    .fontSize(10)
    .fillColor('#1e3a5f')
    .text('PEDIDO SOLICITADO', LEFT, doc.y, { width: WIDTH });
  doc.moveTo(LEFT, doc.y + 3).lineTo(LEFT + WIDTH, doc.y + 3).strokeColor(RULE).stroke();
  doc.moveDown(0.6);
  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor('#111111')
    .text(descripcion || '—', LEFT, doc.y, { width: WIDTH, lineGap: 3 });
  doc.moveDown(1.5);
}

function dibujarFirma(doc: PDFKit.PDFDocument, profesional: string, especialidad: string): void {
  if (doc.y > 660) doc.addPage();
  const y = Math.max(doc.y, 620);
  doc.moveTo(LEFT + 150, y).lineTo(LEFT + WIDTH, y).strokeColor(RULE).stroke();
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(MUTED)
    .text(profesional, LEFT + 150, y + 6, { width: WIDTH - 150, align: 'center' });
  doc
    .font('Helvetica-Bold')
    .fontSize(9)
    .fillColor('#111111')
    .text(toText(especialidad) || 'Profesional solicitante', LEFT + 150, y + 20, {
      width: WIDTH - 150,
      align: 'center',
    });
}

/**
 * Construye el PDF de una orden médica. El llamador debe hacer `doc.pipe(...)` y
 * `doc.end()`; este builder solo dibuja el contenido.
 */
export function generarOrdenPdf(pedido: any): PDFKit.PDFDocument {
  const consulta = pedido.consulta ?? {};
  const paciente = consulta.paciente ?? {};
  const especialista = consulta.especialista ?? {};
  const numeroOrden = `OM-${String(pedido.id ?? '').slice(-8).toUpperCase()}`;

  const doc = createPdf({ info: { Title: `Orden médica ${numeroOrden}`, Author: 'NeuroAgenda' } });
  drawInstitutionalHeader(doc);
  attachInstitutionalPage(doc);

  dibujarTitulo(doc, numeroOrden);
  dibujarBloque(doc, 'Datos del paciente', [
    { label: 'Nombres y apellidos', value: nombrePaciente(paciente) },
    {
      label: 'Identificación',
      value: `${toText(paciente.tipoIdentificacion) ? humanizarEnum(paciente.tipoIdentificacion) : 'Cédula'} ${toText(paciente.numeroIdentificacion)}`.trim(),
    },
    { label: 'Código de paciente', value: toText(paciente.id) || '—' },
    { label: 'Fecha de atención', value: formatDateTime(consulta.cita?.fecha ?? consulta.createdAt) },
  ]);
  dibujarBloque(doc, 'Detalle de la orden', [
    { label: 'Tipo de pedido', value: humanizarEnum(pedido.tipo) },
    { label: 'Urgencia', value: pedido.urgente ? 'Urgente' : 'Normal' },
    { label: 'Estado', value: humanizarEnum(pedido.estado) },
    { label: 'Fecha de emisión', value: formatDateTime(pedido.createdAt) },
  ]);
  dibujarDetalle(doc, toText(pedido.descripcion));
  dibujarFirma(doc, nombreEspecialista(especialista), toText(especialista.especialidad));

  doc
    .font('Helvetica')
    .fontSize(7.5)
    .fillColor(MUTED)
    .text(
      `Emitida electrónicamente por NeuroAgenda · ${numeroOrden} · ${formatDateTime(new Date())}`,
      LEFT,
      758,
      { width: WIDTH, align: 'center' },
    );
  drawInstitutionalFooter(doc);
  return doc;
}
