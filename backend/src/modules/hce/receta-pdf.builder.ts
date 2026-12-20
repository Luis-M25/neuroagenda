import * as fs from 'fs';
import * as path from 'path';
import { PDFDocument, PDFFont, StandardFonts, rgb } from '@cantoo/pdf-lib';
import { LAYOUT, resolveAsset } from './optometry-pdf.utils';
import { dibujarTablaReceta, lineasReceta, TAMANO_TEXTO_RECETA } from './receta-pdf.tabla';
import { publicarPdfOriginal } from './pdf-file';

export interface RecetaPdfData {
  numeroReceta: number;
  fecha: Date | string;
  validezDias?: number;
  estadoEnfermedad?: string | null;
  diagnostico?: string | null;
  signosAlarma?: string | null;
  recomendacionesNoFarmacologicas?: string | null;
  peso?: string | null;
  talla?: string | null;
  alergias?: string | null;
  paciente: {
    nombres: string;
    apellidos: string;
    numeroIdentificacion?: string | null;
    numeroHistoriaClinica?: string | null;
    sexo?: string | null;
    genero?: string | null;
    fechaNacimiento?: Date | string | null;
  };
  especialista: {
    nombres?: string | null;
    apellidos?: string | null;
    primerNombre?: string | null;
    segundoNombre?: string | null;
    primerApellido?: string | null;
    segundoApellido?: string | null;
    telefono?: string | null;
    codigoMsp?: string | null;
    especialidad?: string | null;
  };
  items: Array<{
    medicamento: string;
    presentacion?: string | null;
    formaFarmaceutica?: string | null;
    concentracion?: string | null;
    via?: string | null;
    cantidad?: string | null;
    cantidadLetras?: string | null;
    dosis?: string | null;
    frecuencia?: string | null;
    duracion?: string | null;
    indicaciones?: string | null;
  }>;
  hashDocumento?: string;
}

function clean(value?: string | null): string {
  return (value || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7e\xa0-\xff\n]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalize(value?: string | null): string {
  return clean(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function formatDate(value?: Date | string | null): string {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-');
    return `${day}/${month}/${year}`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
}

function formatDateOnly(value?: Date | string | null): string {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    const [year, month, day] = value.slice(0, 10).split('-');
    return `${day}/${month}/${year}`;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
}

function calculateAge(fechaReceta: Date | string, birthDate?: Date | string | null): { years: string; months: string } {
  if (!birthDate) return { years: '', months: '' };
  const birth = new Date(birthDate);
  if (Number.isNaN(birth.getTime())) return { years: '', months: '' };
  const today = new Date(fechaReceta);
  let years = today.getUTCFullYear() - birth.getUTCFullYear();
  let months = today.getUTCMonth() - birth.getUTCMonth();
  if (months < 0 || (months === 0 && today.getUTCDate() < birth.getUTCDate())) {
    years -= 1;
    months = (months + 12) % 12;
  }
  return { years: String(years), months: String(months) };
}

function fitText(text: string, maxWidth: number, font: PDFFont, size: number): string {
  if (!text) return '';
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text;
  let output = text;
  while (output.length > 1 && font.widthOfTextAtSize(`${output}...`, size) > maxWidth) {
    output = output.slice(0, -1);
  }
  return `${output}...`;
}

function resolveTemplatePath(): string {
  const candidates = [
    path.join(process.cwd(), 'assets', 'plantilla-receta.pdf'),
    path.join(__dirname, '..', '..', '..', '..', 'assets', 'plantilla-receta.pdf'),
  ];
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (!found) throw new Error('No se encontró la plantilla de receta');
  return found;
}

export async function buildRecetaPdf(data: RecetaPdfData, outputPath: string): Promise<string> {
  const templateBytes = await fs.promises.readFile(resolveTemplatePath());
  const pdf = await PDFDocument.load(templateBytes);
  const page = pdf.getPages()[0];
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const black = rgb(0, 0, 0);
  const white = rgb(1, 1, 1);
  const membrete = resolveAsset('informe-membrete.png');
  const pie = resolveAsset('informe-pie.png');
  if (!membrete || !pie) throw new Error('No se encontraron las imágenes institucionales de la receta');
  const membretePdf = await pdf.embedPng(await fs.promises.readFile(membrete));
  const piePdf = await pdf.embedPng(await fs.promises.readFile(pie));
  const dibujarImagenes = (hoja: typeof page) => {
    for (const [image, { x, y, width, height }] of [[membretePdf, LAYOUT.header], [piePdf, LAYOUT.footer]] as const) {
      hoja.drawImage(image, { x, y: hoja.getHeight() - y - height, width, height });
    }
  };
  // Reemplaza el logotipo de la plantilla sin cambiar las posiciones del formulario.
  page.drawRectangle({ x: 30, y: page.getHeight() - 53, width: 208, height: 46, color: white });
  dibujarImagenes(page);

  const draw = (text: string, x: number, y: number, size = 9.96, useBold = false) => {
    const value = clean(text);
    if (!value) return;
    page.drawText(value, { x, y, size, font: useBold ? bold : font, color: black });
  };

  const drawFitted = (text: string, x: number, y: number, maxWidth: number, size = 9.96, useBold = false) => {
    const value = fitText(clean(text), maxWidth, useBold ? bold : font, size);
    if (!value) return;
    draw(value, x, y, size, useBold);
  };

  const continuaciones: { titulo: string; texto: string }[] = [];
  const drawWrapped = (titulo: string, text: string, x: number, y: number, maxWidth: number, maxLines: number) => {
    const lineas = lineasReceta(clean(text), maxWidth, font);
    const superaEspacio = lineas.length > maxLines;
    const visibles = superaEspacio ? [...lineas.slice(0, maxLines - 1), 'Ver continuación al final'] : lineas;
    visibles.forEach((linea, indice) => draw(linea, x, y - indice * 11.5));
    if (superaEspacio) continuaciones.push({ titulo: `${titulo} (texto completo)`, texto: clean(text) });
  };

  const clear = (x: number, y: number, width: number, height: number) => {
    page.drawRectangle({ x, y, width, height, color: white });
  };

  const numeroReceta = Math.max(1, Math.trunc(Number(data.numeroReceta) || 1));
  const numeroTitulo = String(numeroReceta).padStart(3, '0');
  const numeroCompleto = String(numeroReceta).padStart(4, '0');

  clear(341, 754, 28, 12);
  draw(numeroTitulo, 343.63, 759.6, 12, true);

  clear(86, 607, 30, 12);
  draw(numeroCompleto, 88.944, 612.46);

  const pacienteNombre = `${data.paciente.apellidos || ''} ${data.paciente.nombres || ''}`.trim();
  const pacienteDocumento = data.paciente.numeroIdentificacion || '';
  const pacienteHistoria = data.paciente.numeroHistoriaClinica || '';
  const sexoRaw = (data.paciente.sexo || data.paciente.genero || '').toUpperCase();
  const sexo = sexoRaw.startsWith('F') || sexoRaw.startsWith('MUJER') || sexoRaw.startsWith('FEMEN') ? 'F'
    : sexoRaw.startsWith('M') || sexoRaw.startsWith('HOMBRE') || sexoRaw.startsWith('MASCUL') ? 'M'
    : '';
  const fechaNacimiento = formatDateOnly(data.paciente.fechaNacimiento);
  const edad = calculateAge(data.fecha, data.paciente.fechaNacimiento);

  drawFitted(pacienteNombre, 31.92, 711.94, 525);
  drawFitted(pacienteDocumento, 302, 717.94, 145);
  if (sexo === 'F') draw('X', 494, 711.94);
  if (sexo === 'M') draw('X', 526, 711.94);

  drawFitted(pacienteHistoria, 104, 699.46, 80);
  const estado = normalize(data.estadoEnfermedad);
  if (estado.includes('agud')) draw('X', 333, 699.46);
  if (estado.includes('cron')) draw('X', 400, 699.46);

  drawFitted(fechaNacimiento, 128, 686.86, 55);
  drawFitted(edad.years, 218, 686.86, 30);
  if (Number(edad.years) < 5) drawFitted(edad.months, 280, 686.86, 38);

  drawFitted(data.peso || '', 62, 674.38, 45);
  drawFitted(data.talla || '', 218, 662.38, 52);

  const alergiaTexto = clean(data.alergias);
  const tieneAlergias = Boolean(
    alergiaTexto &&
      !/^(no|ninguna|ninguno|sin alergias|no refiere|no refiere alergias)\b/.test(normalize(alergiaTexto)),
  );
  draw('X', tieneAlergias ? 94 : 131.5, 649.9);
  drawFitted(tieneAlergias ? alergiaTexto : 'No refiere', 203, 649.9, 350);

  // El formato impreso dice "(CIE-10)"; lo reemplazamos por una etiqueta
  // neutral porque la receta puede incluir CIE-10 y DSM-5 a la vez.
  clear(32.5, 635.5, 95, 11);
  draw('Diagnóstico:', 31.92, 637.42, 9.96, true);
  drawWrapped('Diagnóstico', data.diagnostico || '', 128, 637.42, 430, 1);

  drawWrapped('Signos de alarma', data.signosAlarma || '', 119.5, 270, 443, 3);
  drawWrapped('Recomendaciones no farmacológicas', data.recomendacionesNoFarmacologicas || '', 119.5, 225.5, 443, 3);

  const especialista = data.especialista;
  const especialistaNombre =
    [especialista.primerNombre, especialista.segundoNombre, especialista.primerApellido, especialista.segundoApellido]
      .filter(Boolean)
      .join(' ') ||
    `${especialista.nombres || ''} ${especialista.apellidos || ''}`.trim();

  drawFitted(especialistaNombre, 118, 164.42, 160);
  drawFitted(especialista.telefono || '', 76, 152.42, 145);
  drawFitted(especialista.codigoMsp || '', 147, 127.94, 105);

  drawFitted(formatDate(data.fecha), 135, 599.98, 130);

  if (Number(data.validezDias || 3) !== 3) {
    clear(248, 584.9, 100, 11.7);
    page.drawLine({
      start: { x: 248, y: 584.98 },
      end: { x: 348, y: 584.98 },
      thickness: 0.48,
      color: black,
    });
    draw(`VALIDEZ DE ${data.validezDias} DÍAS`, 253.97, 587.38);
  }

  pdf.setTitle(`Receta médica ${numeroCompleto}`);
  pdf.setSubject('Receta médica');
  pdf.setAuthor(especialistaNombre || 'Instituto de Neurociencias');
  pdf.setCreator('Sistema de Agendamiento');
  pdf.setProducer('Sistema de Agendamiento');
  if (data.hashDocumento) {
    pdf.setKeywords([`SHA-256:${data.hashDocumento}`, `Receta:${numeroCompleto}`]);
  }

  await dibujarTablaReceta(pdf, font, data.items, clean);
  const agregarContinuacion = () => {
    const hoja = pdf.addPage([page.getWidth(), page.getHeight()]);
    dibujarImagenes(hoja);
    hoja.drawText(`Receta médica N.° ${numeroCompleto} — Continuación`, { x: 32, y: 755, font: bold, size: 12 });
    return hoja;
  };
  for (const { titulo, texto } of continuaciones) {
    const lineas = lineasReceta(texto, 525, font);
    for (let i = 0; i < lineas.length; i += 51) {
      const hoja = agregarContinuacion();
      hoja.drawText(titulo, { x: 32, y: 728, font: bold, size: TAMANO_TEXTO_RECETA });
      lineas.slice(i, i + 51).forEach((linea, indice) => {
        hoja.drawText(linea, { x: 32, y: 709 - indice * 12, font, size: TAMANO_TEXTO_RECETA });
      });
    }
  }
  const bytes = await pdf.save();
  return publicarPdfOriginal(outputPath, (ruta) => fs.promises.writeFile(ruta, bytes, { mode: 0o600 }));
}
