import { coincidePersona } from './busqueda-persona';

const persona = { nombres: 'María Elena', apellidos: 'Ponce Mera', numeroIdentificacion: 'EC42Q' };

describe('Búsqueda de personas', () => {
  it.each(['  marÍA   poNCE ', 'Mera Elena', 'ec42q', '42Q', ''])('encuentra %s', (q) => {
    expect(coincidePersona(persona, q)).toBe(true);
  });

  it('requiere que coincidan todos los términos', () => {
    expect(coincidePersona(persona, 'Ponce Vera')).toBe(false);
  });
});
