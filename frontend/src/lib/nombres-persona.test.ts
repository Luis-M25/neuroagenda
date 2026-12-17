import {
  apellidosDeRegistro, conNombresNormalizados, formatearNombrePropio, joinFirst, nombresDeRegistro, nombreVisible,
} from './nombres-persona';

describe('formato de nombre propio', () => {
  it('corrige lo escrito todo en mayúsculas o todo en minúsculas', () => {
    expect(formatearNombrePropio('ORLEY ANTONIO')).toBe('Orley Antonio');
    expect(formatearNombrePropio('  maría   josé ')).toBe('María José');
    expect(formatearNombrePropio('ANA-MARÍA')).toBe('Ana-María');
  });

  it('deja en minúscula las partículas intermedias', () => {
    expect(formatearNombrePropio('DE LA CRUZ')).toBe('De la Cruz');
    expect(formatearNombrePropio('JUAN DEL VALLE')).toBe('Juan del Valle');
  });

  it('corrige palabra por palabra cuando el texto mezcla mayúsculas y minúsculas', () => {
    expect(formatearNombrePropio('kiara carolina ZAMBRANO vera')).toBe('Kiara Carolina Zambrano Vera');
    expect(formatearNombrePropio('Juan DE LA CRUZ')).toBe('Juan de la Cruz');
    expect(formatearNombrePropio("O'NEIL")).toBe("O'Neil");
  });

  it('respeta las palabras que ya mezclan mayúsculas y minúsculas', () => {
    expect(formatearNombrePropio('McDonald')).toBe('McDonald');
    expect(formatearNombrePropio('De la Torre')).toBe('De la Torre');
    expect(formatearNombrePropio('')).toBe('');
    expect(formatearNombrePropio(undefined)).toBe('');
  });

  it('muestra el nombre completo con ambos nombres y apellidos', () => {
    expect(nombreVisible({ primerNombre: 'ORLEY', segundoNombre: 'ANTONIO', primerApellido: 'ZAMBRANO', segundoApellido: 'VERA' }))
      .toBe('Orley Antonio Zambrano Vera');
    expect(nombreVisible({ nombres: 'MARÍA BELÉN', apellidos: 'CEVALLOS' })).toBe('María Belén Cevallos');
  });

  it('normaliza solo los campos de nombre al guardar', () => {
    expect(conNombresNormalizados({ primerNombre: 'ORLEY', apellidos: 'ZAMBRANO VERA', direccion: 'AV. 4', telefono: '0999999999' }))
      .toEqual({ primerNombre: 'Orley', apellidos: 'Zambrano Vera', direccion: 'AV. 4', telefono: '0999999999' });
  });
});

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

  it('carga el formulario con formato de nombre propio aunque se guardara en mayúsculas', () => {
    expect(nombresDeRegistro({ primerNombre: 'MARÍA', segundoNombre: 'DEL CARMEN' }))
      .toEqual({ primerNombre: 'María', segundoNombre: 'del Carmen', nombres: 'María del Carmen' });
    expect(apellidosDeRegistro({ apellidos: 'zambrano VERA' }))
      .toEqual({ primerApellido: 'Zambrano', segundoApellido: 'Vera', apellidos: 'Zambrano Vera' });
  });

  it('tolera registros vacíos', () => {
    expect(nombresDeRegistro({})).toEqual({ primerNombre: '', segundoNombre: '', nombres: '' });
    expect(apellidosDeRegistro({ primerApellido: '  ' })).toEqual({ primerApellido: '', segundoApellido: '', apellidos: '' });
  });

  it('joinFirst omite partes vacías', () => {
    expect(joinFirst('Ana', '', undefined, ' Lucía ')).toBe('Ana Lucía');
  });
});
