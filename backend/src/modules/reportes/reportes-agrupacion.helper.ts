import * as fs from 'fs';

export interface PacienteBasico {
  id: string;
  nombres: string;
  apellidos: string;
  numeroIdentificacion: string;
}

export interface AsistenciaCitaRow {
  fecha: Date;
  estado: string;
  paciente: PacienteBasico;
}

export interface RegistroHcConsultaRow {
  createdAt: Date;
  firmada: boolean;
  archivoPdfUrl: string | null;
  cita: { fecha: Date } | null;
  paciente: PacienteBasico;
}

function sortByPaciente<T extends { paciente: PacienteBasico }>(items: T[]): T[] {
  return items.sort((a, b) =>
    `${a.paciente.apellidos} ${a.paciente.nombres}`.localeCompare(
      `${b.paciente.apellidos} ${b.paciente.nombres}`,
      'es',
    ),
  );
}

/** Agrupa citas por paciente para mostrar una única fila por persona. */
export function agruparAsistenciasPorPaciente(citas: AsistenciaCitaRow[]) {
  const agrupado = new Map<string, {
    id: string;
    paciente: PacienteBasico;
    totalCitas: number;
    atendidas: number;
    noAsistieron: number;
    pendientes: number;
    canceladas: number;
    primeraCita: Date;
    ultimaCita: Date;
  }>();

  for (const cita of citas) {
    let entry = agrupado.get(cita.paciente.id);
    if (!entry) {
      entry = {
        id: cita.paciente.id,
        paciente: cita.paciente,
        totalCitas: 0,
        atendidas: 0,
        noAsistieron: 0,
        pendientes: 0,
        canceladas: 0,
        primeraCita: cita.fecha,
        ultimaCita: cita.fecha,
      };
      agrupado.set(cita.paciente.id, entry);
    }
    entry.totalCitas++;
    if (cita.estado === 'ATENDIDA') entry.atendidas++;
    else if (cita.estado === 'NO_ASISTIO') entry.noAsistieron++;
    else if (cita.estado === 'CANCELADA') entry.canceladas++;
    else entry.pendientes++;
    if (cita.fecha < entry.primeraCita) entry.primeraCita = cita.fecha;
    if (cita.fecha > entry.ultimaCita) entry.ultimaCita = cita.fecha;
  }

  return sortByPaciente(Array.from(agrupado.values()));
}

/** Agrupa historias clínicas por paciente para mostrar una única fila por persona. */
export function agruparRegistroHcPorPaciente(consultas: RegistroHcConsultaRow[]) {
  const agrupado = new Map<string, {
    id: string;
    paciente: PacienteBasico;
    totalHc: number;
    firmadas: number;
    pendientes: number;
    pdfDisponibles: number;
    primeraFecha: Date;
    ultimaFecha: Date;
  }>();

  for (const consulta of consultas) {
    const fecha = consulta.cita?.fecha ?? consulta.createdAt;
    let entry = agrupado.get(consulta.paciente.id);
    if (!entry) {
      entry = {
        id: consulta.paciente.id,
        paciente: consulta.paciente,
        totalHc: 0,
        firmadas: 0,
        pendientes: 0,
        pdfDisponibles: 0,
        primeraFecha: fecha,
        ultimaFecha: fecha,
      };
      agrupado.set(consulta.paciente.id, entry);
    }
    entry.totalHc++;
    if (consulta.firmada) {
      entry.firmadas++;
      if (consulta.archivoPdfUrl && fs.existsSync(consulta.archivoPdfUrl)) {
        entry.pdfDisponibles++;
      }
    } else {
      entry.pendientes++;
    }
    if (fecha < entry.primeraFecha) entry.primeraFecha = fecha;
    if (fecha > entry.ultimaFecha) entry.ultimaFecha = fecha;
  }

  return sortByPaciente(Array.from(agrupado.values()));
}

export function sortConsultasCronologicamente<
  T extends { numeroConsulta: number | null; createdAt: Date; cita: { fecha: Date; horaInicio: string } | null },
>(consultas: T[]): T[] {
  return [...consultas].sort((a, b) => {
    const dateDiff = (a.cita?.fecha ?? a.createdAt).getTime() - (b.cita?.fecha ?? b.createdAt).getTime();
    if (dateDiff !== 0) return dateDiff;
    const hourDiff = (a.cita?.horaInicio ?? '').localeCompare(b.cita?.horaInicio ?? '');
    if (hourDiff !== 0) return hourDiff;
    return (a.numeroConsulta ?? 0) - (b.numeroConsulta ?? 0);
  });
}

export function formatEcDate(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Guayaquil',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type: string) => parts.find((part) => part.type === type)?.value || '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export function sanitizeFilenamePart(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'sin-dato';
}
