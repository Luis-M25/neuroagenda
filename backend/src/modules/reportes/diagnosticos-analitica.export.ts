import type { DiagnosticosAnaliticaService } from './diagnosticos-analitica.service';
import { leerSeleccion } from './diagnosticos-filtros.sql';
import type { DiagnosticosPdfQueryDto } from './dto/reportes-query.dto';
import {
  createFlow, createPdf, drawInstitutionalPage, flowEnsure, flowParagraph, flowSection, flowTable, formatDate, LAYOUT,
} from '../hce/optometry-pdf.utils';

type Analitica = Awaited<ReturnType<DiagnosticosAnaliticaService['resumen']>>;
const sistema = (valor: string) => ({ CIE10: 'CIE-10', DSM5: 'DSM-5' }[valor] ?? valor);
const estado = (valor: string) => ({ DEFINITIVO: 'Definitivo', PRESUNTIVO: 'Presuntivo' }[valor] ?? valor);
const formatoPorcentaje = new Intl.NumberFormat('es-EC', { style: 'percent', maximumFractionDigits: 1 });
const porcentaje = (valor: number, total: number) => formatoPorcentaje.format(total ? valor / total : 0);
const dia = (fecha: string) => fecha.split('-').reverse().join('/');
/** FEMENINO → Femenino; respeta «Sin información». */
export const generoLabel = (valor: string) => valor ? valor.charAt(0).toLocaleUpperCase('es-EC') + valor.slice(1).toLocaleLowerCase('es-EC') : valor;
export const edadLabel = (valor: string) => valor === 'sin-dato' ? 'Sin información'
  : valor === '60+' ? '60 años o más' : /^\d+-\d+$/.test(valor) ? `${valor.replace('-', ' a ')} años` : valor;
const ordenGenero = (valor: string) => { const i = ['MASCULINO', 'FEMENINO', 'OTRO'].indexOf(valor); return i < 0 ? 9 : i; };
const ordenEdad = ['0-5', '6-11', '12-17', '18-29', '30-59', '60+', 'sin-dato'];
const normalizar = (valor: string) => valor.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function celdaCsv(valor: string | number) {
  const texto = String(valor);
  const seguro = typeof valor === 'string' && (/^[\s\uFEFF]*[=+\-@＝＋－＠]/u.test(texto) || /^[\t\r\n]/.test(texto))
    ? `'${texto}` : texto;
  return `"${seguro.replace(/"/g, '""')}"`;
}

const serializar = (filas: Array<Array<string | number>>) => '\uFEFF' + filas.map((fila) => fila.map(celdaCsv).join(',')).join('\r\n');
const diagnosticosVisibles = (data: Analitica, q = '') => {
  const texto = normalizar(q.trim());
  return data.diagnosticos.filter((fila) => normalizar(`${sistema(fila.sistema)} ${fila.codigo} ${fila.nombre}`).includes(texto));
};
const columnas = ['Sistema', 'Código', 'Diagnóstico', 'Pacientes', '% de pacientes', 'Registros', 'Definitivos', 'Presuntivos'];

function filasDiagnosticos(data: Analitica, q?: string) {
  return diagnosticosVisibles(data, q).map((fila) => [
    sistema(fila.sistema), fila.codigo, fila.nombre, fila.pacientes, porcentaje(fila.pacientes, data.basePacientes),
    fila.registros, fila.confirmados, fila.presuntivos,
  ]);
}

function pdfAnalitica(data: Analitica, filtro: DiagnosticosPdfQueryDto) {
  const doc = createPdf({ info: { Title: 'Reporte de diagnósticos', Author: 'Instituto de Neurociencias — ULEAM' } });
  const buffer = new Promise<Buffer>((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => resolve(Buffer.concat(chunks)));
  });
  let pagina = 0;
  const decorar = () => {
    drawInstitutionalPage(doc);
    const { x, y } = doc;
    doc.fillColor('#475569').font('Helvetica').fontSize(8).text(`Página ${++pagina}`, 480, 756, { width: 68, align: 'right', lineBreak: false });
    doc.x = x;
    doc.y = y;
  };
  doc.on('pageAdded', decorar);
  decorar();
  const flow = createFlow(doc, { x: LAYOUT.hc.left, width: LAYOUT.hc.width, top: 117, bottom: 745 });
  flowSection(flow, 'REPORTE DE DIAGNÓSTICOS · INSTITUTO DE NEUROCIENCIAS ULEAM');
  flowParagraph(flow, `Período: del ${dia(filtro.fechaInicio)} al ${dia(filtro.fechaFin)} · Generado: ${formatDate(data.generadoEn)}`);
  const filtros = [
    filtro.especialidad, filtro.especialistaId ? data.especialistas[0]?.nombre ?? 'Especialista seleccionado' : '',
    filtro.sistemaFiltro && sistema(filtro.sistemaFiltro), filtro.codigo && `${sistema(filtro.sistema ?? '')} ${filtro.codigo}`,
    leerSeleccion(filtro.diagnosticos).map(([sis, codigo]) => `${sistema(sis)} ${codigo}`).join(', '),
    filtro.estado && estado(filtro.estado), filtro.firma && (filtro.firma === 'FIRMADA' ? 'HC firmada' : 'HC sin firmar'),
    filtro.genero && `Género: ${generoLabel(filtro.genero).toLocaleLowerCase('es-EC')}`, filtro.grupoEtario && `Edad: ${edadLabel(filtro.grupoEtario)}`,
    filtro.tipoDiagnostico && (filtro.tipoDiagnostico === 'PRINCIPAL' ? 'Diagnóstico principal' : 'Diagnóstico secundario'),
    filtro.buscarTabla ? `Búsqueda: «${filtro.buscarTabla}»` : '',
  ].filter(Boolean);
  flowParagraph(flow, `Filtros: ${filtros.join(' · ') || 'Todos los diagnósticos activos del período'}`);
  const { total } = data;
  flowParagraph(flow, `Pacientes únicos: ${total.pacientes} de ${data.basePacientes} · Registros: ${total.registros} · Definitivos: ${total.confirmados} · Presuntivos: ${total.presuntivos}`);
  for (const [titulo, filas] of [
    ['Distribución por sistema · registros', data.sistemas.map((fila) => ({ ...fila, nombre: sistema(fila.nombre) }))],
    ['Distribución por estado · registros', data.estados.map((fila) => ({ ...fila, nombre: estado(fila.nombre) }))],
  ] as const) {
    flowSection(flow, titulo);
    for (const fila of filas) {
      flowEnsure(flow, 24);
      const ancho = Math.min(1, fila.registros / Math.max(1, total.registros)) * flow.width;
      doc.font('Helvetica').fontSize(9).fillColor('#1e293b')
        .text(`${fila.nombre}: ${fila.registros} · ${porcentaje(fila.registros, total.registros)}`, flow.x, flow.y, { lineBreak: false });
      doc.rect(flow.x, flow.y + 13, flow.width, 5).fill('#e2e8f0');
      if (ancho) doc.rect(flow.x, flow.y + 13, ancho, 5).fill(fila.nombre === 'DSM-5' ? '#8b5cf6' : '#188b9e');
      flow.y += 25;
    }
  }
  flowSection(flow, 'Detalle agrupado');
  const rows = filasDiagnosticos(data, filtro.buscarTabla);
  if (rows.length) {
    flowTable(flow, columnas.map((label, index) => ({
      label, width: [9, 9, 33, 9, 10, 9, 11, 10][index], align: index >= 3 ? 'right' : 'left',
    })), rows.map((fila) => fila.map(String)), { fontSize: 7.2 });
  } else flowParagraph(flow, 'No existen diagnósticos para los filtros seleccionados.');
  flowParagraph(flow, 'Se cuentan los diagnósticos activos por fecha de registro, ambos días incluidos (hora de Ecuador). Un paciente puede tener varios diagnósticos, por eso los porcentajes pueden sumar más del 100 %. Son registros del instituto, no prevalencia poblacional.');
  doc.end();
  return buffer;
}

export async function exportarAnaliticaDiagnosticos(servicio: DiagnosticosAnaliticaService, filtro: DiagnosticosPdfQueryDto) {
  const formato = filtro.formato ?? 'pdf';
  const nombre = `Diagnosticos_${filtro.fechaInicio}_${filtro.fechaFin}.${formato}`;
  if (formato === 'csv' && filtro.contexto === 'registros') {
    const registros = await servicio.exportarRegistros(filtro);
    return { nombre, tipo: 'text/csv; charset=utf-8', contenido: serializar([
      ['Fecha', 'Identificación', 'Paciente', 'Sistema', 'Código', 'Diagnóstico', 'Especialidad', 'Especialista', 'Estado', 'Firma HC'],
      ...registros.map((fila) => [
        formatDate(fila.fecha), fila.identificacion, fila.paciente, sistema(fila.sistema), fila.codigo,
        fila.descripcion, fila.especialidad, fila.especialista, estado(fila.estado), fila.firmada ? 'Firmada' : 'Sin firmar',
      ]),
    ]) };
  }
  const data = await servicio.resumen(filtro);
  if (formato === 'pdf') return { nombre, tipo: 'application/pdf', contenido: await pdfAnalitica(data, filtro) };
  if (filtro.contexto === 'demografia') {
    const { demografia, total } = data;
    const nombres = new Map(data.diagnosticos.map((fila) => [fila.id, `${sistema(fila.sistema)} ${fila.codigo} · ${fila.nombre}`]));
    const elegidos = leerSeleccion(filtro.diagnosticos).length;
    const alcance = elegidos ? `${elegidos} ${elegidos === 1 ? 'diagnóstico elegido' : 'diagnósticos elegidos'}` : 'Todos los diagnósticos';
    const edades = [...demografia.porEdad].sort((a, b) => ordenEdad.indexOf(a.nombre) - ordenEdad.indexOf(b.nombre));
    const esGenero = filtro.dimensionDemografica === 'genero';
    const etiqueta = esGenero ? generoLabel : edadLabel;
    return { nombre, tipo: 'text/csv; charset=utf-8', contenido: serializar([
      ['Sección', 'Diagnóstico', 'Grupo', 'Pacientes únicos', '% de pacientes'],
      ...edades.map((fila) => ['Grupo etario', alcance, edadLabel(fila.nombre), fila.pacientes, porcentaje(fila.pacientes, total.pacientes)]),
      ...['MASCULINO', 'FEMENINO', 'OTRO'].filter((genero) => !demografia.porGenero.some(({ nombre }) => nombre === genero))
        .map((genero) => ({ nombre: genero, pacientes: 0 })).concat(demografia.porGenero)
        .sort((a, b) => ordenGenero(a.nombre) - ordenGenero(b.nombre)).map((fila) => ['Género', alcance, generoLabel(fila.nombre), fila.pacientes, porcentaje(fila.pacientes, total.pacientes)]),
      ...(esGenero ? demografia.cruceGenero : demografia.cruceEdad).map((fila) => [
        esGenero ? 'Diagnóstico por género' : 'Diagnóstico por grupo etario', nombres.get(fila.id) ?? '', etiqueta(fila.grupo), fila.pacientes, '']),
    ]) };
  }
  return { nombre, tipo: 'text/csv; charset=utf-8', contenido: serializar([columnas, ...filasDiagnosticos(data, filtro.buscarTabla)]) };
}
