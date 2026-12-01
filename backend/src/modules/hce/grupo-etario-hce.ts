const fechaEcuador = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit',
});

export function grupoEtarioHce(nacimiento: Date, referencia = new Date()): 'NINO' | 'ADULTO' {
  const partes = fechaEcuador.formatToParts(referencia);
  const hoy = ['year', 'month', 'day'].map((tipo) => partes.find(({ type }) => type === tipo)?.value).join('');
  // La fecha de nacimiento se guarda como fecha civil representada en UTC.
  const cumple18 = `${nacimiento.getUTCFullYear() + 18}${nacimiento.toISOString().slice(5, 10).replace('-', '')}`;
  return hoy < cumple18 ? 'NINO' : 'ADULTO';
}
