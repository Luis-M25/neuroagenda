import { etiquetaCodigo, etiquetaRol, resumenDetalle } from './etiquetas-auditoria';

describe('etiquetas de auditoría', () => {
  it('convierte los códigos internos en texto legible con tildes', () => {
    expect(etiquetaCodigo('INICIO_SESION')).toBe('Inicio sesión');
    expect(etiquetaCodigo('CREAR_ENFERMERO')).toBe('Crear enfermero');
    expect(etiquetaCodigo('HorarioEspecialista')).toBe('Horario especialista');
    expect(etiquetaCodigo('Administracion')).toBe('Administración');
    expect(etiquetaCodigo(undefined)).toBe('-');
  });

  it('da el nombre de cada rol', () => {
    expect(etiquetaRol('ADMISION_PRINCIPAL')).toBe('Admisión principal');
    expect(etiquetaRol('PORTERO')).toBe('Portería');
    expect(etiquetaRol('OTRO_ROL')).toBe('Otro rol');
  });

  it('resume el detalle sin mostrar JSON', () => {
    expect(resumenDetalle({ email: 'a@b.ec', rol: 'ADMIN', vacio: '' })).toBe('email: a@b.ec · rol: Administrador');
    expect(resumenDetalle('{"motivo":"Prueba"}')).toBe('motivo: Prueba');
    expect(resumenDetalle('texto libre')).toBe('texto libre');
    expect(resumenDetalle(null)).toBe('-');
  });
});
