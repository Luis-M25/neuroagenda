import type { RegionExamen } from './examen-fisico';
import { flowParagraph, flowSection, flowTable, humanizarEnum, toText, type PdfFlow } from './optometry-pdf.utils';

const VACIO = { italic: true, color: '#6b7280' } as const;

const calificacion = (conPatologia: boolean | null) =>
  conPatologia === null ? 'Sin calificar' : conPatologia ? 'Con patología' : 'Sin patología';

export function hcExamenFisicoSection(flow: PdfFlow, consulta: any): void {
  flowSection(flow, 'Examen físico');
  // Las copias firmadas antes del examen por regiones no traen la lista: se imprimen como se firmaron.
  if (consulta.efRegiones === undefined) return formatoFirmadoAnterior(flow, consulta);
  const regiones = consulta.efRegiones as RegionExamen[];
  if (!regiones.length) return flowParagraph(flow, 'Examen físico no evaluado.', VACIO);
  flowTable(
    flow,
    [
      { label: 'Región', width: 1.9 },
      { label: 'Hallazgo', width: 1.5 },
      { label: 'Descripción', width: 4.1 },
    ],
    regiones.map((fila) => [fila.region, calificacion(fila.conPatologia), toText(fila.descripcion)]),
  );
}

function formatoFirmadoAnterior(flow: PdfFlow, consulta: any): void {
  const sistemas: Array<[string, string, string]> = [
    ['Estado general', 'efEstadoGeneral', 'efObsGeneral'],
    ['Cardiovascular', 'efCardiovascular', 'efObsCardio'],
    ['Respiratorio', 'efRespiratorio', 'efObsResp'],
    ['Abdomen', 'efAbdomen', 'efObsAbdomen'],
    ['Neurológico', 'efNeurologico', 'efObsNeuro'],
    ['Extremidades', 'efExtremidades', 'efObsExtrem'],
    ['Piel', 'efPiel', 'efObsPiel'],
    ['Cabeza y cuello', 'efCabezaCuello', 'efObsCabeza'],
  ];
  if (!sistemas.some(([, key]) => toText(consulta[key]) && consulta[key] !== 'NO_EVALUADO')) {
    return flowParagraph(flow, 'Examen físico no evaluado.', VACIO);
  }
  flowTable(
    flow,
    [
      { label: 'Sistema', width: 1.9 },
      { label: 'Hallazgo', width: 1.5 },
      { label: 'Observación', width: 4.1 },
    ],
    sistemas.map(([label, key, obsKey]) => [label, humanizarEnum(consulta[key]), toText(consulta[obsKey])]),
  );
}
