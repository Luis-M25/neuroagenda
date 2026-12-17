import type { Prisma } from '../../generated/prisma/client';
import { sinCopiaEnReceta } from './diagnostico-privado.interceptor';
import { imprimirEvaluacionEspecializada } from './evaluacion-especializada-pdf';
import { textoConsentimiento } from './registros-clinicos';
import { flowParagraph, flowSection, formatDate, humanizarEnum, toText, type PdfFlow } from './optometry-pdf.utils';

export const seccionesAdicionalesInclude = {
  examenMental: true,
  historiaFamiliar: true,
  evaluacionEspecializada: true,
  evaluacionNeuroconductual: true,
  evaluacionNeuropsicometrica: true,
  discusionDiagnostica: true,
  planTratamiento: { include: { objetivos: { orderBy: { numero: 'asc' } } } },
  consentimientos: { orderBy: { createdAt: 'asc' } },
  recetas: {
    where: { firmada: true },
    orderBy: { fecha: 'asc' },
    include: { items: { orderBy: { orden: 'asc' } } },
  },
} satisfies Prisma.ConsultaHCEInclude;

type Consulta = Prisma.ConsultaHCEGetPayload<{ include: typeof seccionesAdicionalesInclude }>;
type Campos = [etiqueta: string, valor: string | number | null | undefined][];
type ModulosFuncionales = Record<string, Prisma.JsonValue | Prisma.InputJsonObject>;

const EMPTY_STYLE = { italic: true, color: '#6b7280' } as const;

function seccionVacia(flow: PdfFlow, titulo: string) {
  flowSection(flow, titulo);
  flowParagraph(flow, 'N/A', EMPTY_STYLE);
}

function campos(flow: PdfFlow, titulo: string, entradas: Campos) {
  const lineas = entradas.filter(([, valor]) => toText(valor));
  if (!lineas.length) {
    seccionVacia(flow, titulo);
    return;
  }
  flowSection(flow, titulo);
  for (const [etiqueta, valor] of lineas) flowParagraph(flow, `${etiqueta}: ${valor}`);
}

export function seccionesAdicionales(flow: PdfFlow, consulta: Partial<Consulta> & {
  paciente?: { vacunas?: { nombre: string; fecha: Date; dosis: string | null; lote: string | null; aplicadoPor: string | null; observacion?: string | null }[] };
  modulosFuncionales?: ModulosFuncionales;
}) {
  campos(flow, 'Evaluación y observaciones', [
    ['Evaluación clínica', consulta.evaluacionClinica], ['Observaciones', consulta.observaciones],
  ]);

  const mental = consulta.examenMental;
  campos(flow, 'Examen mental', mental ? [
    ['Descripción general', mental.descripcionGeneral], ['Conciencia', mental.conciencia],
    ['Memoria', mental.memoria], ['Sensación y percepción', mental.sensacionPercepcion],
    ['Afectividad', mental.afectividad], ['Funciones conativas', mental.funcionesConativas],
    ['Juicio e insight', mental.juicioInsight], ['Atención y concentración', mental.atencionConcentracion],
    ['Orientación', mental.orientacion], ['Pensamiento', mental.pensamiento], ['Lenguaje', mental.lenguaje],
    ['Funciones relacionales', mental.funcionesRelacionales],
  ] : []);

  imprimirEvaluacionEspecializada(flow, consulta);

  const enc = consulta.evaluacionNeuroconductual;
  campos(flow, 'Evaluación neuroconductual', enc ? [
    ['Examen', enc.examen], ['Función motora', enc.funcionMotora], ['Juicio e insight', enc.juicioInsight],
    ['Aprendizaje y memoria', enc.aprendizajeMemoria], ['Conciencia', enc.conciencia], ['Lenguaje', enc.lenguaje],
    ['Visión espacial y construccional', enc.visionEspacialConstruccional], ['Atención y memoria de trabajo', enc.atencionMemoriaTrabajo],
    ['Habilidades aritméticas', enc.habilidadesAritmeticas], ['Abstracción y razonamiento', enc.abstraccionRazonamiento],
    ['Afectividad', enc.afectividad], ['Percepción y pensamiento', enc.percepcionPensamiento],
    ['Descripción general', enc.descripcionGeneral], ['Orientación', enc.orientacion],
    ['Funciones cognitivas y relación', enc.funcionesCognitivasRelacion],
  ] : []);

  const enp = consulta.evaluacionNeuropsicometrica;
  campos(flow, 'Evaluación neuropsicométrica', enp ? [
    ['Alerta', enp.alerta], ['Funciones motoras', enp.funcionesMotoras], ['Orientación', enp.orientacion],
    ['Atención y concentración', enp.atencionConcentracion], ['Memoria', enp.memoria], ['Lenguaje', enp.lenguaje],
    ['Lectura', enp.lectura], ['Escritura', enp.escritura], ['Cálculo', enp.calculo],
    ['Habilidades motoras complejas', enp.habilidadesMotorasComplejas], ['Habilidades visoperceptuales', enp.habilidadesVisoperceptuales],
    ['Problemas afectivos', enp.problemasAfectivos], ['Otras valoraciones', enp.otrasValoraciones],
  ] : []);

  // El diagnóstico clínico es privado de su autor y este PDF lo descargan otros roles.
  const dd = consulta.discusionDiagnostica;
  campos(flow, 'Discusión diagnóstica', dd ? [['Discusión general', dd.discusionGeneral]] : []);

  const plan = consulta.planTratamiento;
  if (plan) {
    campos(flow, 'Plan de tratamiento neuropsicológico', [
      ['Citas asignadas', plan.numeroCitas], ['Estado', humanizarEnum(plan.estado)],
      ['Citas de extensión', plan.citasExtension], ['Motivo de extensión', plan.motivoExtension],
    ]);
    for (const objetivo of plan.objetivos) {
      const niveles: Campos = [
        ['Objetivo +2', objetivo.escalaMas2], ['Observación +2', objetivo.obsMas2],
        ['Objetivo +1', objetivo.escalaMas1], ['Observación +1', objetivo.obsMas1],
        ['Objetivo 0', objetivo.escalaCero], ['Observación 0', objetivo.obsCero],
        ['Objetivo −1', objetivo.escalaMenos1], ['Observación −1', objetivo.obsMenos1],
        ['Objetivo −2', objetivo.escalaMenos2], ['Observación −2', objetivo.obsMenos2],
      ];
      campos(flow, `Objetivo ${objetivo.numero}`, [
        ['Descripción', objetivo.descripcion], ...niveles,
        ['Resultado', objetivo.resultadoFinal], ['Observación general', objetivo.observacion],
      ]);
    }
  } else {
    seccionVacia(flow, 'Plan de tratamiento neuropsicológico');
  }

  const vacunas = consulta.paciente?.vacunas ?? [];
  if (vacunas.length) {
    flowSection(flow, 'Vacunas');
    for (const v of vacunas) {
      flowParagraph(flow, [v.nombre, formatDate(v.fecha), v.dosis && `Dosis: ${v.dosis}`,
        v.lote && `Lote: ${v.lote}`, v.aplicadoPor && `Aplicada por: ${v.aplicadoPor}`, v.observacion].filter(Boolean).join(' · '));
    }
  } else {
    seccionVacia(flow, 'Vacunas');
  }

  if (consulta.consentimientos?.length) {
    flowSection(flow, 'Consentimientos');
    for (const c of consulta.consentimientos) {
      flowParagraph(flow, `${textoConsentimiento(c)}${c.fechaFirma ? ` (${formatDate(c.fechaFirma)})` : ''}`
        + `${c.storageKey || c.archivoUrl ? ' · Archivo adjunto en la HCE' : ''}`);
    }
  } else {
    seccionVacia(flow, 'Consentimientos');
  }

  const recetas = consulta.recetas ?? [];
  if (recetas.length) {
    for (const receta of recetas) {
      campos(flow, `Receta N.° ${receta.numeroReceta}`, [
        ['Fecha', formatDate(receta.fecha)], ['Diagnóstico', sinCopiaEnReceta(receta.diagnostico)],
        ['Indicaciones', receta.indicaciones], ['Signos de alarma', receta.signosAlarma],
        ['Recomendaciones no farmacológicas', receta.recomendacionesNoFarmacologicas],
      ]);
      for (const item of receta.items) {
        const medicamento = [item.medicamento, item.presentacion, item.formaFarmaceutica, item.concentracion].filter(Boolean).join(' · ');
        const posologia = [item.dosis, item.via, item.frecuencia, item.duracion, item.indicaciones].filter(Boolean).join(', ');
        const cantidad = item.cantidad ? `Cantidad: ${item.cantidad}${item.cantidadLetras ? ` (${item.cantidadLetras})` : ''}` : '';
        flowParagraph(flow, [medicamento, posologia, cantidad].filter(Boolean).join(' — '));
      }
    }
  } else {
    seccionVacia(flow, 'Recetas');
  }

  const ocupacion = consulta.modulosFuncionales?.ocupacion_escolaridad;
  if (ocupacion && typeof ocupacion === 'object' && !Array.isArray(ocupacion)) {
    const anteriores = Array.isArray(ocupacion.entradasOcupacionales) ? ocupacion.entradasOcupacionales : [];
    imprimirOcupacion(flow, ocupacion, 'Historial ocupacional y escolaridad');
    for (const entrada of anteriores) {
      if (!entrada || typeof entrada !== 'object' || Array.isArray(entrada)) continue;
      const { datos, fecha } = entrada;
      if (!datos || typeof datos !== 'object' || Array.isArray(datos)) continue;
      imprimirOcupacion(flow, datos, `Registro ocupacional anterior${typeof fecha === 'string' ? ` · ${formatDate(new Date(fecha))}` : ''}`);
    }
  } else {
    seccionVacia(flow, 'Historial ocupacional y escolaridad');
  }

  const actividad = consulta.modulosFuncionales?.actividad_funcional;
  const textoActividad = actividad && typeof actividad === 'object' && !Array.isArray(actividad)
    ? toText(actividad.texto)
    : '';
  campos(flow, 'Actividad y funcionalidad', [['Evaluación', textoActividad]]);
}

function imprimirOcupacion(flow: PdfFlow, ocupacion: Prisma.JsonObject | Prisma.InputJsonObject, titulo: string) {
    const entradasOcupacion: Campos = [
      ['Historial ocupacional', toText(ocupacion.historialOcupacional)],
      ['Perfil ocupacional', toText(ocupacion.perfilOcupacional)],
      ['Ocupación', toText(ocupacion.ocupacionTexto)],
      ['Etiquetas de ocupación', toText(ocupacion.ocupacionEtiquetas)],
      ['Nivel académico', toText(ocupacion.nivelAcademico)],
      ['Escolaridad', toText(ocupacion.escolaridadTexto)],
      ['Etiquetas de escolaridad', toText(ocupacion.escolaridadEtiquetas)],
    ];
    const responsables = Array.isArray(ocupacion.responsables)
      ? ocupacion.responsables.filter(
          (r): r is Prisma.JsonObject => Boolean(r) && typeof r === 'object' && !Array.isArray(r),
        )
      : [];
    if (entradasOcupacion.some(([, v]) => toText(v)) || !responsables.length) {
      campos(flow, titulo, entradasOcupacion);
    }
    for (const responsable of responsables) {
      campos(flow, 'Responsable de cuidado', [
        ['Nombre', toText(responsable.nombre)], ['Parentesco', toText(responsable.parentesco)],
        ['Contacto', toText(responsable.contacto)],
      ]);
    }
}
