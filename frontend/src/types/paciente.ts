export interface Paciente {
  id: string;
  nombres: string;
  apellidos: string;
  identificacion: string;
  numeroIdentificacion?: string;
  email?: string;
  telefono?: string;
  fechaNacimiento?: string;
  bloqueado?: boolean;
  motivoBloqueo?: string;
}

export interface InasistenciaPaciente {
  id: string;
  pacienteId: string;
  contador: number;
  especialidad: string;
  ultimaInasistencia: string | null;
  notificacionEnviada: boolean;
}

export interface ReporteInasistencia extends InasistenciaPaciente {
  paciente: {
    nombres: string;
    apellidos: string;
    identificacion: string;
    telefono?: string;
  };
}
