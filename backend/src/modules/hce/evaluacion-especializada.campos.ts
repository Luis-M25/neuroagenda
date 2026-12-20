import { BadRequestException } from '@nestjs/common';

export const LIMITE_CAMPO_EVALUACION = 1000;

export const bloquesEvaluacion = [
  { modulo: 'evaluacion_especializada_medicos', titulo: 'Antecedentes médicos personales', campos: {
    traumatismoCraneal: 'Lesión cerrada de la cabeza',
    perdidaConciencia: 'Episodios de pérdida de conciencia',
    epilepsia: 'Epilepsia o ataques de apoplejía',
    cerebrovascular: 'Accidentes y otras anormalidades cerebrovasculares',
    cardiometabolico: 'Enfermedad cardíaca, hipertensión, diabetes o EPOC',
    infecciones: 'Enfermedades infecciosas',
    degenerativas: 'Enfermedades degenerativas',
    metabolicos: 'Trastornos metabólicos',
    encefalopatia: 'Encefalopatía tóxica',
    congenitos: 'Trastornos congénitos o del desarrollo',
    demencia: 'Trastornos demenciales',
    impedimentosFisicos: 'Impedimentos físicos',
    sustancias: 'Uso de alcohol o drogas',
    perdidaVisualAuditiva: 'Historial de pérdida visual o auditiva',
    dispositivos: 'Uso de dispositivos electrónicos',
    medicamentosPrevios: 'Medicamentos y dosis pasadas',
    proveedores: 'Profesionales o proveedores tratantes previos y actuales',
    otrosMedicos: 'Otros',
  } },
  { modulo: 'evaluacion_especializada_vocales', titulo: 'Antecedentes vocales', campos: {
    disfonia: 'Disfonía', afonia: 'Afonía', ardor: 'Ardor', globusFaringeo: 'Globus faríngeo',
    fonastenia: 'Fonastenia', fonalgia: 'Fonalgia', secreciones: 'Secreciones', tos: 'Tos',
    parestesia: 'Parestesia', acidez: 'Acidez', carraspera: 'Carraspera', antecedentesVocales: 'Otros antecedentes vocales',
  } },
  { modulo: 'evaluacion_especializada_psiquiatrico', titulo: 'Historial psiquiátrico personal', campos: {
    sintomas: 'Síntomas y quejas',
    inicioCurso: 'Inicio y curso de los síntomas',
    gravedad: 'Extensión y gravedad',
    hallazgos: 'Hallazgos en evaluaciones anteriores y actuales',
    hospitalizaciones: 'Hospitalizaciones',
    intentosPrevios: 'Intentos de suicidio previos',
    tratamientoPsiquiatrico: 'Tratamiento pasado y actual',
    impactoCotidiano: 'Impacto en la vida cotidiana',
    otrosPsiquiatricos: 'Otros',
  } },
  { modulo: 'evaluacion_especializada_patologicos_familiares', titulo: 'Antecedentes patológicos familiares', campos: {
    edadEstadoSaludFamiliares: 'Edad, salud o motivo de fallecimiento',
    historialPerdidaVisualAuditiva: 'Historial de pérdida visual o auditiva',
    historialPsiquiatricoFamiliar: 'Historial psiquiátrico familiar',
    historialMedicoNeurologico: 'Historial médico y neurológico familiar',
    otrosPatologicosFamiliares: 'Otros',
  } },
  { modulo: 'evaluacion_especializada_prenatal', titulo: 'Historia prenatal', campos: {
    complicacionesPrenatales: 'Complicaciones durante el embarazo',
    exposicionPrenatal: 'Exposición a tabaco, alcohol, drogas u otros tóxicos',
    duracionEmbarazo: 'Duración del embarazo',
    edadMaterna: 'Edad de la madre al dar a luz',
    otrosPrenatales: 'Otros',
  } },
  { modulo: 'evaluacion_especializada_perinatal', titulo: 'Historia perinatal', campos: {
    duracionParto: 'Duración del trabajo de parto',
    complicacionesParto: 'Complicaciones del parto',
    apgar: 'Calificaciones de Apgar',
    pesoNacimiento: 'Peso al nacer',
    problemasNeonatales: 'Problemas neonatales',
    otrosPerinatales: 'Otros',
  } },
  { modulo: 'evaluacion_especializada_postnatal', titulo: 'Historia postnatal', campos: {
    lactancia: 'Lactancia',
    hitoMotorGrueso: 'Edad del hito motor grueso',
    hitoMotorFino: 'Edad del hito motor fino',
    hitoLenguaje: 'Edad del hito de lenguaje',
    hitoSocial: 'Edad del hito social',
    hitoCognitivo: 'Edad del hito cognitivo',
    complicacionesPostnatales: 'Complicaciones postnatales',
    enfermedadesInfancia: 'Enfermedades y lesiones durante la infancia',
    conductaInfancia: 'Problemas de conducta',
    otrosPostnatales: 'Otros',
  } },
  { modulo: 'evaluacion_especializada_educativo', titulo: 'Historial educativo', campos: {
    nivelEducativo: 'Nivel de estudios alcanzado',
    escuelas: 'Escuelas o instituciones',
    fortalezasAcademicas: 'Fortalezas y debilidades académicas',
    dificultadCursos: 'Tipo y dificultad de los cursos',
    calificaciones: 'Promedio de calificaciones',
    dificultadesAprendizaje: 'Historial de deficiencia de aprendizaje',
    historialTdah: 'Historial de TDAH',
    educacionEspecial: 'Educación especial o apoyos educativos',
    otrosEducativos: 'Otros',
  } },
  { modulo: 'evaluacion_especializada_vocacional', titulo: 'Historial vocacional', campos: {
    puestosTrabajo: 'Fechas y tipos de puestos de trabajo',
    motivosSalida: 'Motivos de salida',
    estabilidadLaboral: 'Estabilidad laboral',
    logrosLaborales: 'Nivel más alto de logros',
    responsabilidadLaboral: 'Complejidad, responsabilidad e independencia',
    desempenoLaboral: 'Evaluaciones de desempeño',
    otrosVocacionales: 'Otros',
  } },
  { modulo: 'evaluacion_especializada_familiar', titulo: 'Historia familiar', campos: {
    estructuraDinamicaFamiliar: 'Estructura y dinámica familiar (registro anterior)',
    estructuraFamiliar: 'Estructura de la familia actual',
    dinamicaFamiliar: 'Dinámica de la familia actual',
    subjetividadFamiliar: 'Subjetividad de la familia actual',
    logrosEducativos: 'Logros educativos de familiares',
    logrosOcupacionales: 'Logros ocupacionales de familiares',
    trasfondoCultural: 'Trasfondo cultural',
    otrosHistoriaFamiliar: 'Otros',
  } },
] satisfies Array<{ modulo: string; titulo: string; campos: Record<string, string> }>;

export const camposFamiliares = new Set([
  'edadEstadoSaludFamiliares', 'historialPerdidaVisualAuditiva', 'historialPsiquiatricoFamiliar',
  'historialMedicoNeurologico', 'estructuraDinamicaFamiliar', 'logrosEducativos', 'logrosOcupacionales', 'trasfondoCultural',
]);
const camposPermitidos = new Set(bloquesEvaluacion.flatMap((bloque) => Object.keys(bloque.campos)));
const camposSoloLectura = new Set(['perdidaVisualAuditiva', 'historialPerdidaVisualAuditiva']);

export function validarCamposEvaluacion(datos: unknown): Record<string, string> {
  if (datos == null || typeof datos !== 'object' || Array.isArray(datos)) {
    throw new BadRequestException('Los datos de evaluación deben ser un objeto');
  }
  const entradas = Object.entries(datos);
  if (entradas.some(([campo]) => camposSoloLectura.has(campo))) {
    throw new BadRequestException('El historial de pérdida visual o auditiva es de solo lectura');
  }
  if (entradas.some(([campo, valor]) => !camposPermitidos.has(campo)
    || typeof valor !== 'string' || valor.length > LIMITE_CAMPO_EVALUACION)) {
    throw new BadRequestException('Campo de evaluación inválido o demasiado largo');
  }
  return Object.fromEntries(entradas.map(([campo, valor]) => [campo, valor.trim()]));
}
