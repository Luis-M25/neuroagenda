import * as fs from 'fs';
import { PDFDocument } from '@cantoo/pdf-lib';
import { parseEcDate } from '../../common/utils/date-ec.utils';
import {
  LAYOUT,
  attachInstitutionalPage,
  createFlow,
  createPdf,
  drawInstitutionalPage,
  flowEnsure,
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

function initInstitutionalReport(title: string, paciente?: PacientePdfHeader | null): {
  doc: PDFKit.PDFDocument;
  flow: PdfFlow;
} {
  const doc = createPdf({
    margins: { top: LAYOUT.hc.top, bottom: 120, left: LAYOUT.hc.left, right: LAYOUT.hc.left },
    info: {
      Title: paciente ? `${title} — ${nombrePaciente(paciente)}` : title,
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
    .text(paciente ? `${nombrePaciente(paciente)}  ·  CI/ID: ${toText(paciente.numeroIdentificacion) || '—'}` : 'Todos los pacientes', 0, 126, {
      width: 595.28,
      align: 'center',
    });
  flow.y = 144;

  return { doc, flow };
}

type DiagnosticoPdf = {
  fecha: Date; codigo: string; sistema: string; descripcion: string; estado: string;
  tipo: string; firmada: boolean; especialidad: string; especialista: string;
};

function imprimirFichaDiagnostico(flow: PdfFlow, d: DiagnosticoPdf, numero: number, fecha: string, tituloGrupo?: string) {
  const { doc, x, width } = flow;
  const interior = 9;
  const anchoFecha = 82;
  const anchoTitulo = width - interior * 3 - anchoFecha;
  const anchoTexto = width - interior * 2;
  const titulo = `${String(numero).padStart(2, '0')}  ·  ${d.sistema} ${d.codigo}`;
  const especialidad = `${d.especialidad} · ${d.especialista}`;
  const estado = `${humanizarEnum(d.estado)} · ${humanizarEnum(d.tipo)} · ${d.firmada ? 'HC firmada' : 'HC sin firmar'}`;
  const descripcion = toText(d.descripcion) || 'Sin descripción registrada.';

  doc.font('Helvetica-Bold').fontSize(10);
  const altoFranja = Math.max(23, doc.heightOfString(titulo, { width: anchoTitulo }) + 12);
  doc.font('Helvetica').fontSize(8.5);
  const altoDatos = doc.heightOfString(`${especialidad}\n${estado}`, { width: anchoTexto, lineGap: 2 });
  doc.font('Helvetica').fontSize(9.5);
  const altoDescripcion = doc.heightOfString(descripcion, { width: anchoTexto, lineGap: 2 });
  const altoGrupo = tituloGrupo ? 18 : 0;
  flowEnsure(flow, Math.min(altoGrupo + altoFranja + altoDatos + altoDescripcion + 25, flow.bottom - flow.top));
  if (tituloGrupo) flowSection(flow, tituloGrupo);

  const y = flow.y;
  doc.rect(x, y, width, altoFranja).fill('#eef4fa');
  doc.rect(x, y, 3, altoFranja).fill('#1f4e79');
  doc.font('Helvetica-Bold').fontSize(10).fillColor('#1f4e79')
    .text(titulo, x + interior, y + 6, { width: anchoTitulo });
  doc.font('Helvetica-Bold').fontSize(9).fillColor('#1f4e79')
    .text(fecha, x + width - anchoFecha - interior, y + 7, { width: anchoFecha, align: 'right' });
  doc.font('Helvetica').fontSize(8.5).fillColor('#4b5563')
    .text(`${especialidad}\n${estado}`, x + interior, y + altoFranja + 6, { width: anchoTexto, lineGap: 2 });
  doc.font('Helvetica').fontSize(9.5).fillColor('#111111')
    .text(descripcion, x + interior, doc.y + 4, { width: anchoTexto, lineGap: 2 });

  const borde = doc.y + 6;
  if (borde < flow.bottom) {
    doc.moveTo(x, borde).lineTo(x + width, borde).lineWidth(0.5).strokeColor('#cbd5e1').stroke();
  }
  flow.y = borde + 11;
}

export async function buildDiagnosticosPdf({ paciente, grupos, fechaInicio, fechaFin, total }: {
  paciente: PacientePdfHeader | null;
  grupos: Array<{ paciente: PacientePdfHeader; diagnosticos: DiagnosticoPdf[] }>;
  fechaInicio: string;
  fechaFin: string;
  total: number;
}): Promise<Buffer> {
  const { doc, flow } = initInstitutionalReport('Reporte de diagnósticos por paciente', paciente);
  flow.bottom = doc.page.height - doc.page.margins.bottom;
  const formato = new Intl.DateTimeFormat('es-EC', { timeZone: 'America/Guayaquil', day: '2-digit', month: '2-digit', year: 'numeric' });
  flowSection(flow, 'Resumen del período');
  flowKeyValues(flow, [
    { label: 'Desde', value: formato.format(parseEcDate(fechaInicio)) },
    { label: 'Hasta', value: formato.format(parseEcDate(fechaFin)) },
    { label: 'Fecha de emisión', value: formatLongDate(new Date()) },
    { label: 'Diagnósticos activos', value: String(total) },
    ...(paciente ? [] : [{ label: 'Pacientes con diagnósticos', value: String(grupos.length) }]),
  ]);
  if (!grupos.length) flowParagraph(flow, 'Sin diagnósticos activos para las fechas seleccionadas.', { italic: true });

  for (const { paciente: titular, diagnosticos } of grupos) {
    const titulo = paciente ? 'Detalle cronológico de diagnósticos' : `${nombrePaciente(titular)} · CI/ID: ${titular.numeroIdentificacion}`;
    diagnosticos.forEach((d, indice) => imprimirFichaDiagnostico(flow, d, indice + 1, formato.format(d.fecha), indice === 0 ? titulo : undefined));
  }
  return pdfToBuffer(doc);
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
