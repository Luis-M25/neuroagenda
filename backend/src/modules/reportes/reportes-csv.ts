/** Encabezados de los CSV de reportes: frase con mayúscula inicial y tildes, igual que en pantalla. */
export const CSV_HEADERS: Record<string, string[]> = {
  'no-asistidos': ['Paciente', 'Identificación', 'Teléfono', 'Especialidad', 'Total de inasistencias', 'Fecha', 'Hora', 'Especialista'],
  'citas-por-especialista': ['Especialista', 'Especialidad', 'Total', 'Pendientes', 'Confirmadas', 'Atendidas', 'Canceladas', 'No asistieron'],
  dashboard: ['Indicador', 'Valor'],
  'asistencias-por-paciente': ['Paciente', 'Identificación', 'Fecha', 'Hora de inicio', 'Hora de fin', 'Especialidad', 'Especialista', 'Estado', 'Lugar'],
  'registro-hc': ['Fecha', 'Hora', 'Paciente', 'Identificación', 'Número de consulta', 'Especialidad', 'Especialista', 'Estado de la HC', 'PDF disponible'],
};

const ESTADOS_CITA: Record<string, string> = {
  PENDIENTE: 'Pendiente', CONFIRMADA: 'Confirmada', EN_ESPERA: 'En espera', EN_ATENCION: 'En atención', ATENDIDA: 'Atendida',
  NO_ASISTIO: 'No asistió', CANCELADA: 'Cancelada', REAGENDADA: 'Reagendada', RESERVADO: 'Reservado',
};

/** NO_ASISTIO → «No asistió». */
export const etiquetaEstadoCita = (estado: string) => ESTADOS_CITA[estado] ?? estado;

const NOMBRES_CSV: Record<string, string> = {
  'no-asistidos': 'Inasistencias', 'citas-por-especialista': 'Citas_por_especialista', dashboard: 'Indicadores',
  'asistencias-por-paciente': 'Asistencias', 'registro-hc': 'Registro_HC',
};

/** Nombre del archivo CSV con el mismo formato que los PDF: Tipo_AAAA-MM-DD.csv (fecha de Ecuador). */
export const nombreCsv = (tipo: string) =>
  `${NOMBRES_CSV[tipo] ?? 'Reporte'}_${new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guayaquil' }).format(new Date())}.csv`;
