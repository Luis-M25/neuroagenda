import { BadRequestException } from '@nestjs/common';

export function validarEnfermedadActual(data: { enfermedadActual?: string | null }) {
  if (!data.enfermedadActual?.trim()) {
    throw new BadRequestException('Registre Enfermedad actual antes de guardar o firmar la consulta');
  }
}

export function validarDatosConsulta(data: {
  tipoConsulta?: string | null;
  condicionConsulta?: string | null;
  formaConsulta?: string | null;
  tipoAtencion?: string | null;
  motivoConsulta?: string | null;
}) {
  const tipoConsulta = data.tipoConsulta?.trim() || '';
  const condicionConsulta = data.condicionConsulta?.trim() || '';
  const formaConsulta = data.formaConsulta?.trim() || '';
  const tipoAtencion = data.tipoAtencion?.trim() || '';

  const faltantes: string[] = [];
  if (!tipoConsulta) faltantes.push('tipo de consulta');
  if (!condicionConsulta) faltantes.push('condición');
  if (!formaConsulta) faltantes.push('forma');
  if (!tipoAtencion) faltantes.push('tipo de atención');
  if (!data.motivoConsulta?.trim()) faltantes.push('motivo de consulta');
  if (faltantes.length > 0) {
    throw new BadRequestException(`Complete los datos de la consulta: ${faltantes.join(', ')}`);
  }

  if (!['Consulta inicial', 'Llamada telefónica', 'Evaluación', 'Tratamiento', 'Control'].includes(tipoConsulta)) {
    throw new BadRequestException('Tipo de consulta no válido');
  }
  if (!['Primera vez', 'Subsecuente'].includes(condicionConsulta)) {
    throw new BadRequestException('Condición de consulta no válida');
  }
  if (tipoConsulta === 'Consulta inicial' && condicionConsulta !== 'Primera vez') {
    throw new BadRequestException('Consulta inicial requiere la condición Primera vez');
  }
  if (['Control', 'Evaluación', 'Tratamiento'].includes(tipoConsulta) && condicionConsulta !== 'Subsecuente') {
    throw new BadRequestException(`${tipoConsulta} requiere una consulta subsecuente`);
  }
  if (!['Presencial', 'Virtual'].includes(formaConsulta)) {
    throw new BadRequestException('Forma de consulta no válida');
  }
  const atencionesPresenciales = ['Atención en el instituto', 'Emergencia', 'Hospitalizacion', 'Domiciliaria'];
  const esRemota = tipoAtencion === 'Atención remota';
  const esHistorica = tipoAtencion === 'Consulta externa';
  if (!esRemota && !esHistorica && !atencionesPresenciales.includes(tipoAtencion)) {
    throw new BadRequestException('Tipo de atención no válido');
  }

  if (tipoConsulta === 'Llamada telefónica' && formaConsulta !== 'Virtual') {
    throw new BadRequestException('Una llamada telefónica debe registrarse con forma Virtual');
  }
  if (formaConsulta === 'Virtual' && !esRemota && !esHistorica) {
    throw new BadRequestException('La modalidad Virtual requiere Atención remota');
  }
  if (esRemota && formaConsulta !== 'Virtual') {
    throw new BadRequestException('La Atención remota requiere modalidad Virtual');
  }
}
