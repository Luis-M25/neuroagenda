export type ConsultaHCE = Record<string, any> & {
  id: string;
  createdAt: string;
};

export type ContenidoResumenConsulta = {
  diagnosticos: string[];
  prescripciones: string[];
  evoluciones: string[];
  pedidos: string[];
  signosVitales: string[];
  optometria: string[];
};

const MESES_CORTOS = [
  'ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN',
  'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC',
];

export function fechaConsulta(valor?: string | null): number {
  const fecha = Date.parse(valor || '');
  return Number.isNaN(fecha) ? 0 : fecha;
}

export function formatoFecha(valor?: string | null): string {
  const fecha = new Date(valor ?? '');
  if (Number.isNaN(fecha.getTime())) return 'Fecha no disponible';
  return fecha.toLocaleDateString('es-EC', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function fechaResumen(valor?: string | null): string {
  const fecha = new Date(valor ?? '');
  if (Number.isNaN(fecha.getTime())) return '—';
  const mes = MESES_CORTOS[fecha.getUTCMonth()].toLowerCase();
  return `${fecha.getUTCDate()} ${mes}. ${fecha.getUTCFullYear()}`;
}

export function textoEvolucion(evolucion: any): string {
  return evolucion.nota || [evolucion.subjetivo, evolucion.objetivo, evolucion.analisis, evolucion.plan]
    .filter(Boolean)
    .join(' · ');
}

export function contenidoResumenConsulta(consulta: ConsultaHCE): ContenidoResumenConsulta {
  return {
    diagnosticos: consulta.diagnosticos?.map((d: any) => d.descripcion || d.codigo || d.codigoCIE10).filter(Boolean) || [],
    prescripciones: consulta.prescripciones?.map((p: any) => (
      [p.medicamento, p.dosis].filter(Boolean).join(' · ')
    )).filter(Boolean) || [],
    evoluciones: consulta.evoluciones?.map(textoEvolucion).filter(Boolean) || [],
    pedidos: consulta.pedidos?.map((p: any) => (
      [p.descripcion || p.tipo, p.resultadoUrl && 'Resultado disponible'].filter(Boolean).join(' · ')
    )).filter(Boolean) || [],
    signosVitales: consulta.signosVitales?.length ? ['Signos vitales registrados'] : [],
    optometria: consulta.optometriaInforme ? ['Informe de optometría registrado'] : [],
  };
}

export function resumenConsulta(consulta: ConsultaHCE): string {
  const contenido = contenidoResumenConsulta(consulta);
  const resumen: string[] = [];

  if (contenido.diagnosticos.length) resumen.push(`Diagnóstico: ${contenido.diagnosticos.join('; ')}`);
  if (contenido.prescripciones.length) resumen.push(`Prescripción: ${contenido.prescripciones.join('; ')}`);
  if (contenido.evoluciones.length) resumen.push(`Evolución: ${contenido.evoluciones.join('; ')}`);
  if (contenido.pedidos.length) resumen.push(`Solicitudes/resultados: ${contenido.pedidos.join('; ')}`);
  if (contenido.signosVitales.length) resumen.push('Signos vitales registrados');
  if (contenido.optometria.length) resumen.push(contenido.optometria[0]);
  return resumen.join(' · ');
}
