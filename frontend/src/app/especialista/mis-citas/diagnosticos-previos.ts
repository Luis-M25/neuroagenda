import type { HistorialDiagnostico } from '@/lib/api/hce.api';

/**
 * Diagnósticos de la historia del paciente que no pertenecen a la consulta abierta.
 * Si la cita aún no tiene consulta, todos los diagnósticos son referencia previa.
 */
export function filtrarDiagnosticosPrevios(
  diagnosticos: HistorialDiagnostico[],
  consultaId: string | null,
): HistorialDiagnostico[] {
  if (!consultaId) return diagnosticos;
  return diagnosticos.filter((diagnostico) => diagnostico.consultaId !== consultaId);
}
