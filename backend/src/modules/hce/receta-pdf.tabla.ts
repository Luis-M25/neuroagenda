import { PDFDocument, PDFFont, rgb } from '@cantoo/pdf-lib';
import type { RecetaPdfData } from './receta-pdf.builder';

export const TAMANO_TEXTO_RECETA = 9.96;

const columnas = [28.68, 115.82, 180.62, 251.45, 324.67, 391.27, 566.76];
const superior = 535.99;
const inferior = 284.09;
const altoLinea = 11.5;
const margen = 4;
const color = rgb(0, 0, 0);
const maxLineas = Math.floor((superior - inferior - 2 * margen) / altoLinea);
type Fila = string[][];

export function lineasReceta(texto: string, ancho: number, fuente: PDFFont): string[] {
  const lineas: string[] = [];
  let linea = '';
  for (const palabra of texto.split(' ').filter(Boolean)) {
    const siguiente = linea ? `${linea} ${palabra}` : palabra;
    if (fuente.widthOfTextAtSize(siguiente, TAMANO_TEXTO_RECETA) <= ancho) {
      linea = siguiente;
      continue;
    }
    if (linea) lineas.push(linea);
    linea = '';
    for (const letra of palabra) {
      if (fuente.widthOfTextAtSize(linea + letra, TAMANO_TEXTO_RECETA) > ancho) {
        lineas.push(linea);
        linea = '';
      }
      linea += letra;
    }
  }
  if (linea) lineas.push(linea);
  return lineas;
}

export async function dibujarTablaReceta(pdf: PDFDocument, fuente: PDFFont, items: RecetaPdfData['items'], limpiar: (texto?: string | null) => string) {
  const paginas: Fila[][] = [[]];
  let espacio = superior - inferior;
  for (const item of items) {
    const celdas = [
      [item.medicamento, item.presentacion].filter(Boolean).join(' '),
      item.formaFarmaceutica || item.presentacion,
      item.concentracion,
      item.via,
      [item.cantidad, item.cantidadLetras && `(${item.cantidadLetras})`].filter(Boolean).join(' '),
      [item.dosis, item.frecuencia, item.duracion, item.indicaciones].filter(Boolean).join(', '),
    ].map((campo, i) => lineasReceta(limpiar(campo), columnas[i + 1] - columnas[i] - 2 * margen, fuente));
    const lineas = Math.max(...celdas.map((celda) => celda.length), 1);
    for (let inicio = 0; inicio < lineas; inicio += maxLineas) {
      const parte = celdas.map((celda) => celda.slice(inicio, inicio + maxLineas));
      const alto = altoFila(parte);
      if (alto > espacio) {
        paginas.push([]);
        espacio = superior - inferior;
      }
      paginas[paginas.length - 1].push(parte);
      espacio -= alto;
    }
  }

  const hojas = pdf.getPages();
  for (let i = 1; i < paginas.length; i++) {
    const [copia] = await pdf.copyPages(pdf, [0]);
    hojas.push(pdf.addPage(copia));
  }
  paginas.forEach((filas, i) => {
    const hoja = hojas[i];
    let y = superior;
    filas.forEach((fila) => {
      fila.forEach((lineas, columna) => lineas.forEach((texto, indice) => {
        hoja.drawText(texto, {
          x: columnas[columna] + margen, y: y - margen - TAMANO_TEXTO_RECETA - indice * altoLinea,
          size: TAMANO_TEXTO_RECETA, font: fuente, color,
        });
      }));
      y -= altoFila(fila);
      if (y > inferior) hoja.drawLine({
        start: { x: columnas[0], y }, end: { x: columnas[columnas.length - 1], y }, thickness: 0.5, color,
      });
    });
  });
}

function altoFila(fila: Fila) {
  return Math.max(31, Math.max(...fila.map((celda) => celda.length)) * altoLinea + 2 * margen);
}
