import { modulosConfiguradosHce } from './modulos-hce';

describe('Diagnóstico y discusión', () => {
  it.each([
    [true, false, 'PRIMERA_VEZ', 'SUBSECUENTE', true, 'PRIMERA_VEZ'],
    [false, true, 'PRIMERA_VEZ', 'SUBSECUENTE', true, 'SUBSECUENTE'],
    [true, true, 'PRIMERA_VEZ', 'SUBSECUENTE', true, 'SIEMPRE'],
    [true, true, 'SUBSECUENTE', 'SUBSECUENTE', true, 'SUBSECUENTE'],
    [false, false, 'SIEMPRE', 'SIEMPRE', false, 'SIEMPRE'],
  ])('combina diagnósticos (%s) y discusión (%s) en una sola opción', (codigo, discusion, momentoCodigo, momentoDiscusion, habilitado, momento) => {
    const modulos = modulosConfiguradosHce([
      { modulo: 'diagnosticos', habilitado: codigo, orden: 7, momento: momentoCodigo },
      { modulo: 'diagnostico_discusion', habilitado: discusion, orden: 5, momento: momentoDiscusion },
    ]);
    expect(modulos.filter(({ modulo }) => ['diagnosticos', 'diagnostico_discusion'].includes(modulo))).toEqual([
      expect.objectContaining({ modulo: 'diagnosticos', label: 'Diagnóstico y discusión', habilitado, momento }),
    ]);
  });
});
