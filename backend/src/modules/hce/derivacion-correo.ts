import { html } from '../../common/utils/html';

interface Persona {
  nombres: string;
  apellidos: string;
}

export interface DatosCorreoDerivacion {
  paciente: Persona & { numeroIdentificacion?: string | null };
  especialidadDestino: string;
  prioridad: string;
  motivo: string;
  observacion?: string | null;
  origen?: (Persona & { especialidad: string }) | null;
}

/** Correo al especialista que recibe una derivación. Los textos los escribe el médico: se escapan al generar el HTML. */
export function correoDerivacion({ paciente, especialidadDestino, prioridad, motivo, observacion, origen }: DatosCorreoDerivacion): string {
  const derivadoPor = origen ? `${origen.nombres} ${origen.apellidos} (${origen.especialidad})` : 'Administración';
  return html`<h2>Nueva derivación de paciente</h2>
             <p><strong>Paciente:</strong> ${paciente.nombres} ${paciente.apellidos} (${paciente.numeroIdentificacion})</p>
             <p><strong>Especialidad destino:</strong> ${especialidadDestino}</p>
             <p><strong>Prioridad:</strong> ${prioridad}</p>
             <p><strong>Motivo:</strong> ${motivo}</p>
             <p><strong>Derivado por:</strong> ${derivadoPor}</p>
             ${observacion ? html`<p><strong>Observación:</strong> ${observacion}</p>` : ''}
             <p>La cita será coordinada por Admisión.</p>`.toString();
}
