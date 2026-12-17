import { coincidePersona, contieneBusqueda, normalizarBusqueda } from './busqueda-persona';

const persona = { nombres: 'María Elena', apellidos: 'Ponce Mera', numeroIdentificacion: 'EC42Q' };

describe('Búsqueda de personas', () => {
  it.each(['  marÍA   poNCE ', 'Mera Elena', 'ec42q', '42Q', ''])('encuentra %s', (q) => {
    expect(coincidePersona(persona, q)).toBe(true);
  });

  it('requiere que coincidan todos los términos', () => {
    expect(coincidePersona(persona, 'Ponce Vera')).toBe(false);
  });

  it('no distingue mayúsculas ni tildes', () => {
    expect(coincidePersona(persona, 'MARIA PONCE')).toBe(true);
    expect(coincidePersona({ nombres: 'Maria', apellidos: 'Perez' }, 'maría pérez')).toBe(true);
  });

  it('busca también en el segundo nombre y el segundo apellido guardados', () => {
    const guardado = { nombres: 'Michael', apellidos: 'Castelo', segundoNombre: 'Javier', segundoApellido: 'Caiza' };
    expect(coincidePersona(guardado, 'javier caiza')).toBe(true);
  });

  it('normaliza el texto y busca subcadenas', () => {
    expect(normalizarBusqueda('  ÁNGEL   Muñoz ')).toBe('angel munoz');
    expect(contieneBusqueda('Terapia Ocupacional', 'OCUPACIONAL')).toBe(true);
    expect(contieneBusqueda('Fisioterapia', 'neuro')).toBe(false);
    expect(contieneBusqueda(null, '')).toBe(true);
  });
});
