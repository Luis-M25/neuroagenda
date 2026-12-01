import { bloquesEvaluacion } from './evaluacion-especializada.campos';

export const MODULOS_OBLIGATORIOS = ['antecedentes', 'consulta'] as const;
const ordenObligatorio = new Map<string, number>(MODULOS_OBLIGATORIOS.map((modulo, orden) => [modulo, orden]));

export const MODULOS_HCE = [
  { key: 'consulta', label: 'Consulta', orden: 0 },
  { key: 'antecedentes', label: 'Antecedentes', orden: 1 },
  { key: 'alergias', label: 'Alergias', orden: 2 },
  { key: 'signos_vitales', label: 'Signos Vitales', orden: 3 },
  { key: 'examen_fisico', label: 'Examen Físico', orden: 4 },
  { key: 'diagnosticos', label: 'Diagnósticos', orden: 5 },
  { key: 'examenes', label: 'Exámenes', orden: 6 },
  { key: 'pedidos', label: 'Pedidos', orden: 7 },
  { key: 'prescripcion', label: 'Receta', orden: 8 },
  { key: 'tratamiento', label: 'Tratamiento', orden: 9 },
  { key: 'evolucion', label: 'Evolución', orden: 10 },
  { key: 'vacunas', label: 'Vacunas', orden: 11 },
  { key: 'consentimientos', label: 'Consentimientos', orden: 12 },
  { key: 'observaciones', label: 'Observaciones', orden: 14 },
  { key: 'habitos', label: 'Hábitos', orden: 15 },
  { key: 'historial_enfermedad', label: 'Enfermedad Actual', orden: 17 },
  { key: 'eval_neuroconductual', label: 'Evaluación Neuroconductual', orden: 18 },
  { key: 'eval_neuropsicometrica', label: 'Evaluación Neuropsicométrica', orden: 19 },
  { key: 'diagnostico_discusion', label: 'Diagnóstico - Discusión Diagnóstica', orden: 20 },
  { key: 'optometria', label: 'Historia Clínica Optometría', orden: 21 },
  { key: 'indicaciones', label: 'Indicaciones', orden: 22 },
  { key: 'ocupacion_escolaridad', label: 'Historial ocupacional', orden: 23 },
  { key: 'actividad_funcional', label: 'Actividad y Funcionalidad', orden: 24 },
  { key: 'evaluacion', label: 'Evaluación', orden: 27 },
  ...bloquesEvaluacion.map(({ modulo, titulo }, indice) => ({ key: modulo, label: titulo, orden: 28 + indice })),
];

export function momentoModuloNuevo(modulo: string) {
  if (modulo === 'historial_enfermedad') return 'PRIMERA_VEZ';
  if (modulo === 'evaluacion') return 'SUBSECUENTE';
  return 'SIEMPRE';
}

type ModuloGuardado = { modulo: string; orden: number; habilitado: boolean; momento?: string };

export function modulosConfiguradosHce(filas: ModuloGuardado[]) {
  const porModulo = new Map(filas.map((fila) => [fila.modulo, fila]));
  const tieneConsulta = porModulo.get('consulta')?.habilitado ?? false;
  const modulos = MODULOS_HCE.map(({ key: modulo, label, orden }) => {
    const fila = porModulo.get(modulo);
    const fijo = ordenObligatorio.get(modulo);
    const heredado = tieneConsulta && ['historial_enfermedad', 'indicaciones', 'habitos'].includes(modulo);
    return {
      modulo,
      label,
      orden: fijo ?? fila?.orden ?? orden,
      habilitado: fijo !== undefined || (fila?.habilitado ?? heredado),
      obligatorio: fijo !== undefined,
      momento: fijo !== undefined ? 'SIEMPRE' : fila?.momento,
      configurado: !!fila,
    };
  });
  // Las dos posiciones fijas preceden a cualquier orden de una especialidad antigua.
  return modulos
    .sort((a, b) => Number(b.obligatorio) - Number(a.obligatorio) || a.orden - b.orden)
    .map((modulo, orden) => ({ ...modulo, orden }));
}
