import { apellidosDeRegistro, joinFirst, nombresDeRegistro } from './nombres-persona';

describe('nombres de un registro para editar', () => {
  it('conserva el segundo nombre y el segundo apellido guardados', () => {
    const registro = {
      primerNombre: 'Michael', segundoNombre: 'Javier', primerApellido: 'Castelo', segundoApellido: 'Caiza',
      nombres: 'Michael Javier', apellidos: 'Castelo Caiza',
    };
    expect(nombresDeRegistro(registro)).toEqual({ primerNombre: 'Michael', segundoNombre: 'Javier', nombres: 'Michael Javier' });
    expect(apellidosDeRegistro(registro)).toEqual({ primerApellido: 'Castelo', segundoApellido: 'Caiza', apellidos: 'Castelo Caiza' });
  });

  it('no inventa un segundo nombre cuando no existe', () => {
    const registro = { primerNombre: 'Erick', segundoNombre: null, primerApellido: 'Espinel', segundoApellido: undefined };
    expect(nombresDeRegistro(registro)).toEqual({ primerNombre: 'Erick', segundoNombre: '', nombres: 'Erick' });
    expect(apellidosDeRegistro(registro)).toEqual({ primerApellido: 'Espinel', segundoApellido: '', apellidos: 'Espinel' });
  });

  it('reconstruye la nómina completa aunque `nombres` esté incompleto', () => {
    expect(nombresDeRegistro({ primerNombre: 'Michael', segundoNombre: 'Javier', nombres: 'Michael' }).nombres).toBe('Michael Javier');
  });

  it('parte el texto completo en registros antiguos sin partes guardadas', () => {
    expect(nombresDeRegistro({ nombres: 'María  Belén  Cevallos' })).toEqual({
      primerNombre: 'María', segundoNombre: 'Belén Cevallos', nombres: 'María Belén Cevallos',
    });
    expect(apellidosDeRegistro({ apellidos: 'Navarrete' })).toEqual({ primerApellido: 'Navarrete', segundoApellido: '', apellidos: 'Navarrete' });
  });

  it('tolera registros vacíos', () => {
    expect(nombresDeRegistro({})).toEqual({ primerNombre: '', segundoNombre: '', nombres: '' });
    expect(apellidosDeRegistro({ primerApellido: '  ' })).toEqual({ primerApellido: '', segundoApellido: '', apellidos: '' });
  });

  it('joinFirst omite partes vacías', () => {
    expect(joinFirst('Ana', '', undefined, ' Lucía ')).toBe('Ana Lucía');
  });
});
