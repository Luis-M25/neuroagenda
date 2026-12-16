import type { Antecedente } from '../../generated/prisma/client';
import { bloquesEvaluacion } from './evaluacion-especializada.campos';
import { flowParagraph, flowSection, flowTable, formatDate, humanizarEnum, toText, type PdfFlow } from './optometry-pdf.utils';

export function imprimirAntecedentes(flow: PdfFlow, antecedentes: Antecedente[]) {
  const familiar = (registro: Antecedente) => registro.ambito === 'FAMILIAR' || registro.tipo === 'FAMILIAR';
  const grupos = [
    { titulo: 'Antecedentes personales', registros: antecedentes.filter((a) => !familiar(a)) },
    { titulo: 'Antecedentes familiares registrados', registros: antecedentes.filter(familiar) },
  ];
  for (const { titulo, registros } of grupos) {
    flowSection(flow, titulo);
    if (!registros.length) {
      flowParagraph(flow, 'Sin antecedentes registrados.', { italic: true });
      continue;
    }
    flowTable(flow, [
      { label: 'Categoría', width: 1.4 },
      { label: 'Descripción', width: 2.8 },
      { label: 'Parentesco', width: 1.2 },
      { label: 'Fecha', width: 1.2 },
      { label: 'Observación', width: 2.1 },
    ], registros.map((a) => [
      humanizarEnum(a.categoria || a.tipo), toText(a.descripcion), toText(a.parentesco),
      formatDate(a.fecha ?? a.fechaDiagnostico), toText(a.observacion),
    ]));
  }
}

export function imprimirEvaluacionEspecializada(flow: PdfFlow, consulta: {
  historiaFamiliar?: object | null;
  evaluacionEspecializada?: { datos: unknown } | null;
}) {
  const datos = consulta.evaluacionEspecializada?.datos;
  const evaluacion = datos && typeof datos === 'object' && !Array.isArray(datos) ? datos : {};
  const valores: Record<string, unknown> = { ...evaluacion, ...consulta.historiaFamiliar };
  for (const { titulo, campos } of bloquesEvaluacion) {
    const lineas = Object.entries(campos).filter(([clave]) => toText(valores[clave]));
    if (!lineas.length && titulo !== 'Historia familiar') continue;
    flowSection(flow, titulo);
    if (!lineas.length) flowParagraph(flow, 'N/A', { italic: true, color: '#6b7280' });
    for (const [clave, etiqueta] of lineas) flowParagraph(flow, `${etiqueta}: ${toText(valores[clave])}`);
  }
}
