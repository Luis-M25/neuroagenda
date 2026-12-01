import * as fs from 'fs';
import { PDFDocument } from 'pdf-lib';
import {
  LAYOUT,
  attachInstitutionalPage,
  createFlow,
  createPdf,
  drawInstitutionalPage,
  flowKeyValues,
  flowParagraph,
  flowSection,
  flowTable,
  formatDate,
  formatLongDate,
  humanizarEnum,
  nombreEspecialista,
  nombrePaciente,
  toText,
  type PdfFlow,
} from '../hce/optometry-pdf.utils';

export interface PacientePdfHeader {
  nombres: string;
  apellidos: string;
  numeroIdentificacion: string;
}

export interface AsistenciaPdfItem {
  fecha: Date;
  horaInicio: string;
  horaFin: string;
  estado: string;
  especialidad: string;
  lugar: string;
  especialista: { nombres: string; apellidos: string; especialidad: string };
}

export interface RegistroHcPdfItem {
  numeroConsulta: number | null;
  createdAt: Date;
  firmada: boolean;
  archivoPdfUrl: string | null;
  cita: { fecha: Date; horaInicio: string } | null;
  especialista: { nombres: string; apellidos: string; especialidad: string };
}

function pdfToBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.end();
  });
}

function initInstitutionalReport(title: string, paciente: PacientePdfHeader): {
  doc: PDFKit.PDFDocument;
  flow: PdfFlow;
} {
  const doc = createPdf({
    margins: { top: LAYOUT.hc.top, bottom: 120, left: LAYOUT.hc.left, right: LAYOUT.hc.left },
    info: {
      Title: `${title} — ${nombrePaciente(paciente)}`,
      Subject: title,
      Creator: 'Instituto de Neurociencias — Ecuador',
      Producer: 'Instituto de Neurociencias — Ecuador',
    },
  });
  attachInstitutionalPage(doc);
  drawInstitutionalPage(doc);

  const flow = createFlow(doc, {
    x: LAYOUT.hc.left,
    width: LAYOUT.hc.width,
    top: LAYOUT.hc.top,
    bottom: LAYOUT.hc.bottom,
  });

  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .fillColor('#111111')
    .text(title.toUpperCase(), 0, 108, { width: 595.28, align: 'center' });
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor('#4b5563')
    .text(`${nombrePaciente(paciente)}  ·  CI/ID: ${toText(paciente.numeroIdentificacion) || '—'}`, 0, 126, {
      width: 595.28,
      align: 'center',
    });
  flow.y = 144;

  return { doc, flow };
}

/** Genera el PDF cronológico de asistencias/citas para un paciente. */
export async function buildAsistenciasPacientePdf(
  paciente: PacientePdfHeader,
  citas: AsistenciaPdfItem[],
): Promise<Buffer> {
  const { doc, flow } = initInstitutionalReport('Registro de asistencias por paciente', paciente);

  const atendidas = citas.filter((c) => c.estado === 'ATENDIDA').length;
  const noAsistieron = citas.filter((c) => c.estado === 'NO_ASISTIO').length;
  const canceladas = citas.filter((c) => c.estado === 'CANCELADA').length;
  const pendientes = citas.length - atendidas - noAsistieron - canceladas;

  flowSection(flow, 'Resumen del paciente');
  flowKeyValues(flow, [
    { label: 'Paciente', value: nombrePaciente(paciente) },
    { label: 'Identificación', value: toText(paciente.numeroIdentificacion) || '—' },
    { label: 'Fecha de emisión', value: formatLongDate(new Date()) },
    {
      label: 'Totales',
      value: `${citas.length} citas (${atendidas} atendidas, ${noAsistieron} no asistió, ${pendientes} pendientes/activas, ${canceladas} canceladas)`,
    },
  ]);

  flowSection(flow, 'Detalle cronológico de citas');
  if (!citas.length) {
    flowParagraph(flow, 'Sin citas registradas para los filtros seleccionados.', { italic: true, color: '#6b7280' });
  } else {
    flowTable(
      flow,
      [
        { label: 'Fecha', width: 1.2 },
        { label: 'Hora', width: 1.2 },
        { label: 'Especialidad', width: 1.8 },
        { label: 'Especialista', width: 2.1 },
        { label: 'Lugar', width: 1.5 },
        { label: 'Estado', width: 1.4 },
      ],
      citas.map((c) => [
        formatDate(c.fecha),
        `${c.horaInicio}–${c.horaFin}`,
        toText(c.especialidad),
        nombreEspecialista(c.especialista),
        toText(c.lugar) || '—',
        humanizarEnum(c.estado),
      ]),
    );
  }

  return pdfToBuffer(doc);
}

/** Genera el PDF cronológico de registro de historias clínicas (por N.° de consulta y especialidad). */
export async function buildRegistroHcPacientePdf(
  paciente: PacientePdfHeader,
  consultas: RegistroHcPdfItem[],
): Promise<Buffer> {
  const { doc, flow } = initInstitutionalReport('Registro cronológico de historias clínicas', paciente);

  const firmadas = consultas.filter((c) => c.firmada).length;
  const pendientes = consultas.length - firmadas;

  flowSection(flow, 'Resumen del paciente');
  flowKeyValues(flow, [
    { label: 'Paciente', value: nombrePaciente(paciente) },
    { label: 'Identificación', value: toText(paciente.numeroIdentificacion) || '—' },
    { label: 'Fecha de emisión', value: formatLongDate(new Date()) },
    { label: 'Historias clínicas', value: `${consultas.length} registradas (${firmadas} firmadas, ${pendientes} pendientes)` },
  ]);

  flowSection(flow, 'Detalle cronológico por número de consulta');
  if (!consultas.length) {
    flowParagraph(flow, 'Sin historias clínicas registradas para los filtros seleccionados.', {
      italic: true,
      color: '#6b7280',
    });
  } else {
    const counters = new Map<string, number>();
    const rows = consultas.map((c) => {
      const espKey = toText(c.especialista.especialidad).toLowerCase();
      const fallbackNum = (counters.get(espKey) ?? 0) + 1;
      counters.set(espKey, fallbackNum);
      const numero = String(c.numeroConsulta ?? fallbackNum).padStart(3, '0');
      const fecha = c.cita?.fecha ?? c.createdAt;
      const pdfOk = Boolean(c.firmada && c.archivoPdfUrl && fs.existsSync(c.archivoPdfUrl));
      return [
        `#${numero} ${toText(c.especialista.especialidad)}`,
        formatDate(fecha),
        toText(c.cita?.horaInicio) || '—',
        nombreEspecialista(c.especialista),
        c.firmada ? 'Firmada' : 'Pendiente',
        pdfOk ? 'Disponible' : 'No disponible',
      ];
    });

    flowTable(
      flow,
      [
        { label: 'N.° / Especialidad', width: 2.3 },
        { label: 'Fecha', width: 1.1 },
        { label: 'Hora', width: 0.9, align: 'center' },
        { label: 'Especialista', width: 2.1 },
        { label: 'Estado HC', width: 1.2 },
        { label: 'PDF', width: 1.2 },
      ],
      rows,
    );
  }

  return pdfToBuffer(doc);
}

/** Combina múltiples PDFs firmados en un único PDF en orden cronológico. */
export async function mergeHcPdfs(files: Array<{ path: string }>): Promise<Buffer> {
  const merged = await PDFDocument.create();
  for (const file of files) {
    const bytes = fs.readFileSync(file.path);
    const source = await PDFDocument.load(bytes);
    const pages = await merged.copyPages(source, source.getPageIndices());
    for (const page of pages) {
      merged.addPage(page);
    }
  }
  const saved = await merged.save();
  return Buffer.from(saved);
}
