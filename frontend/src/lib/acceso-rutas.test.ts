import { rolesDeRuta } from './acceso-rutas';

describe('acceso por ruta', () => {
  it('reserva Admisión y Control de portería al personal que las usa', () => {
    expect(rolesDeRuta('/admin/admision')).toEqual(['ADMISION']);
    expect(rolesDeRuta('/admin/portero')).toEqual(['ADMISION', 'PORTERO']);
  });

  it('deja el resto del panel a administración y admisión, sin portería', () => {
    expect(rolesDeRuta('/admin')).toEqual(['ADMIN', 'ADMISION', 'ADMISION_PRINCIPAL']);
    expect(rolesDeRuta('/admin/pacientes/123')).not.toContain('PORTERO');
    // Un prefijo parecido no hereda la regla de otra sección.
    expect(rolesDeRuta('/admin/admisiones')).toEqual(['ADMIN', 'ADMISION', 'ADMISION_PRINCIPAL']);
  });

  it('deja Auditoría HC solo al auditor', () => {
    expect(rolesDeRuta('/auditor')).toEqual(['AUDITOR']);
  });
});
