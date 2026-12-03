import { validarDatosConsulta } from './hce-consulta.validation';

describe('Consulta inicial', () => {
  const datos = {
    tipoConsulta: 'Consulta inicial',
    condicionConsulta: 'Primera vez',
    formaConsulta: 'Presencial',
    tipoAtencion: 'Consulta externa',
    motivoConsulta: 'Motivo de prueba',
  };

  it('admite una consulta inicial con condición Primera vez', () => {
    expect(() => validarDatosConsulta(datos)).not.toThrow();
  });

  it('rechaza una consulta inicial marcada como Subsecuente', () => {
    expect(() => validarDatosConsulta({ ...datos, condicionConsulta: 'Subsecuente' })).toThrow(/Primera vez/);
  });

  it.each([
    ['Presencial', 'Atención en el instituto'],
    ['Virtual', 'Atención remota'],
    ['Presencial', 'Consulta externa'],
    ['Virtual', 'Consulta externa'],
  ])('admite modalidad %s con tipo %s', (formaConsulta, tipoAtencion) => {
    expect(() => validarDatosConsulta({ ...datos, formaConsulta, tipoAtencion })).not.toThrow();
  });

  it.each([
    ['Virtual', 'Atención en el instituto'],
    ['Presencial', 'Atención remota'],
  ])('rechaza modalidad %s con tipo %s', (formaConsulta, tipoAtencion) => {
    expect(() => validarDatosConsulta({ ...datos, formaConsulta, tipoAtencion })).toThrow(/Atención remota/);
  });
});
