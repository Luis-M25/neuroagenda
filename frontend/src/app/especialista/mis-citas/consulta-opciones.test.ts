import { cambiarConsulta } from './consulta-opciones';

const datos = {
  tipoConsulta: 'Control', condicionConsulta: 'Subsecuente',
  formaConsulta: 'Presencial', tipoAtencion: 'Domiciliaria', motivoConsulta: 'Texto clínico',
};

it('al pasar una atención domiciliaria a virtual completa consulta externa', () => {
  expect(cambiarConsulta(datos, 'formaConsulta', 'Virtual')).toEqual({
    ...datos, formaConsulta: 'Virtual', tipoAtencion: 'Consulta externa',
  });
});

it('una llamada completa modalidad virtual y consulta externa', () => {
  expect(cambiarConsulta(datos, 'tipoConsulta', 'Llamada telefónica')).toEqual({
    ...datos, tipoConsulta: 'Llamada telefónica', formaConsulta: 'Virtual', tipoAtencion: 'Consulta externa',
  });
});

it.each(['Emergencia', 'Hospitalizacion', 'Domiciliaria'])('%s completa modalidad presencial', (tipoAtencion) => {
  expect(cambiarConsulta({ ...datos, formaConsulta: '', tipoAtencion: '' }, 'tipoAtencion', tipoAtencion)).toEqual({
    ...datos, tipoAtencion,
  });
});
