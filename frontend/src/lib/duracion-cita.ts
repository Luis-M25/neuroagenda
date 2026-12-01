export const DURACION_CITA_MINUTOS = 60;

export function horaFinCita(inicio: string) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(inicio)) return '';
  const [hora, minuto] = inicio.split(':').map(Number);
  const fin = hora * 60 + minuto + DURACION_CITA_MINUTOS;
  if (fin >= 24 * 60) return '';
  return `${String(Math.floor(fin / 60)).padStart(2, '0')}:${String(fin % 60).padStart(2, '0')}`;
}

export function minutosEntreHoras(inicio: string, fin: string) {
  const [horaInicio, minutoInicio] = inicio.split(':').map(Number);
  const [horaFin, minutoFin] = fin.split(':').map(Number);
  return (horaFin - horaInicio) * 60 + minutoFin - minutoInicio;
}

export function permiteTurnoCompleto(horario: {
  diaSemana: number; activo: boolean; horaInicio: string; horaFin: string;
}, diaSemana: number) {
  return horario.diaSemana === diaSemana && horario.activo === true &&
    minutosEntreHoras(horario.horaInicio, horario.horaFin) >= DURACION_CITA_MINUTOS;
}
