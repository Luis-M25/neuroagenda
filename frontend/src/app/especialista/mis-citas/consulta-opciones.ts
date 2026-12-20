export interface DatosConsulta {
  tipoConsulta: string;
  condicionConsulta: string;
  formaConsulta: string;
  tipoAtencion: string;
}

const llamada = 'Llamada telefónica';
export const consultaInicial = 'Consulta inicial';
export const tiposConsulta = [consultaInicial, llamada, 'Evaluación', 'Tratamiento', 'Control'];
export const atencionInstituto = 'Atención en el instituto';
export const atencionRemota = 'Atención remota';
const atencionesPresenciales = [
  { value: atencionInstituto, label: atencionInstituto },
  { value: 'Emergencia', label: 'Emergencia' },
  { value: 'Hospitalizacion', label: 'Hospitalización' },
  { value: 'Domiciliaria', label: 'A domicilio' },
];
export const tiposAtencion = [
  ...atencionesPresenciales,
  { value: atencionRemota, label: atencionRemota },
];

const guiaPorCondicion = {
  'Primera vez': {
    proposito: 'Evaluación inicial',
    motivo: 'Describa el síntoma o problema que trae al paciente y desde cuándo lo presenta.',
    diagnostico: 'Identificar la condición con base en la evaluación.',
    historia: 'Registrar los antecedentes y hallazgos iniciales de la condición.',
    tratamiento: 'Establecer el plan de tratamiento inicial, si corresponde.',
  },
  Subsecuente: {
    proposito: 'Seguimiento y control',
    motivo: 'Indique la condición en seguimiento y describa qué cambió desde la última consulta.',
    diagnostico: 'Revisar y actualizar el diagnóstico según la evolución.',
    historia: 'Actualizar la historia clínica con cambios y hallazgos nuevos.',
    tratamiento: 'Registrar si se continúa, modifica o finaliza el tratamiento.',
  },
} as const;

export function guiaConsulta(condicion: string) {
  return condicion === 'Primera vez' || condicion === 'Subsecuente' ? guiaPorCondicion[condicion] : undefined;
}

export function esLlamada(data: DatosConsulta) {
  return data.tipoConsulta === llamada;
}

export function requierePresencial(tipo: string) {
  return atencionesPresenciales.some(({ value }) => value === tipo);
}

export function tipoAtencionVisible(data: DatosConsulta) {
  if (data.tipoAtencion !== 'Consulta externa') return data.tipoAtencion;
  return data.formaConsulta === 'Virtual' ? atencionRemota : atencionInstituto;
}

export function requiereSubsecuente(tipo: string) {
  return ['Control', 'Evaluación', 'Tratamiento'].includes(tipo);
}

export function cambiarConsulta<T extends DatosConsulta>(data: T, campo: keyof DatosConsulta, valor: string): T {
  const siguiente = { ...data, [campo]: valor };
  if (siguiente.tipoConsulta === consultaInicial) siguiente.condicionConsulta = 'Primera vez';
  if (requiereSubsecuente(siguiente.tipoConsulta)) siguiente.condicionConsulta = 'Subsecuente';
  if (campo === 'condicionConsulta') return siguiente;
  if (esLlamada(siguiente)) {
    return { ...siguiente, formaConsulta: 'Virtual', tipoAtencion: atencionRemota };
  }
  if (siguiente.formaConsulta === 'Virtual') return { ...siguiente, tipoAtencion: atencionRemota };
  if (requierePresencial(siguiente.tipoAtencion)) return { ...siguiente, formaConsulta: 'Presencial' };
  if (siguiente.formaConsulta === 'Presencial') return { ...siguiente, tipoAtencion: atencionInstituto };
  if (siguiente.tipoAtencion === atencionRemota) {
    return { ...siguiente, formaConsulta: 'Virtual' };
  }
  return siguiente;
}
