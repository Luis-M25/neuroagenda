import { atencionInstituto, atencionRemota, cambiarConsulta, consultaInicial, tipoAtencionVisible } from './consulta-opciones';

const datos = {
  tipoConsulta: 'Control', condicionConsulta: 'Subsecuente',
  formaConsulta: 'Presencial', tipoAtencion: 'Domiciliaria', motivoConsulta: 'Texto clínico',
};

it('al pasar una atención domiciliaria a virtual completa Atención remota', () => {
  expect(cambiarConsulta(datos, 'formaConsulta', 'Virtual')).toEqual({
    ...datos, formaConsulta: 'Virtual', tipoAtencion: atencionRemota,
  });
});

it('una llamada completa modalidad virtual y Atención remota', () => {
  expect(cambiarConsulta(datos, 'tipoConsulta', 'Llamada telefónica')).toEqual({
    ...datos, tipoConsulta: 'Llamada telefónica', formaConsulta: 'Virtual', tipoAtencion: atencionRemota,
  });
});

it.each(['', atencionRemota])('Presencial completa Atención en el instituto si el tipo anterior es %p', (tipoAtencion) => {
  expect(cambiarConsulta({ ...datos, tipoAtencion }, 'formaConsulta', 'Presencial').tipoAtencion).toBe(atencionInstituto);
});

it('conserva un tipo presencial específico y presenta el dato histórico según su modalidad', () => {
  expect(cambiarConsulta(datos, 'formaConsulta', 'Presencial').tipoAtencion).toBe('Domiciliaria');
  const historica = { ...datos, tipoAtencion: 'Consulta externa' };
  expect(tipoAtencionVisible(historica)).toBe(atencionInstituto);
  expect(tipoAtencionVisible({ ...historica, formaConsulta: 'Virtual' })).toBe(atencionRemota);
});

it('una consulta inicial fija Primera vez y conserva el motivo', () => {
  const inicial = cambiarConsulta(datos, 'tipoConsulta', consultaInicial);
  expect(inicial).toEqual({ ...datos, tipoConsulta: consultaInicial, condicionConsulta: 'Primera vez' });
  expect(cambiarConsulta(inicial, 'condicionConsulta', 'Subsecuente')).toEqual(inicial);
  expect(cambiarConsulta(inicial, 'tipoConsulta', 'Control')).toEqual(datos);
});

it.each(['Emergencia', 'Hospitalizacion', 'Domiciliaria'])('%s completa modalidad presencial', (tipoAtencion) => {
  expect(cambiarConsulta({ ...datos, formaConsulta: '', tipoAtencion: '' }, 'tipoAtencion', tipoAtencion)).toEqual({
    ...datos, tipoAtencion,
  });
});
