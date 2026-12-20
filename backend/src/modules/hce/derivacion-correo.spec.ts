import { correoDerivacion } from './derivacion-correo';

const base = {
  paciente: { nombres: 'Ana María', apellidos: 'Pérez', numeroIdentificacion: '1712345678' },
  especialidadDestino: 'Neurología',
  prioridad: 'ALTA',
  motivo: 'Cefalea con FC < 60 lpm; descartar <bradicardia sinusal>',
  origen: { nombres: 'Carlos', apellidos: 'Rosero', especialidad: 'Medicina General' },
};

describe('correo de derivación', () => {
  it('muestra el texto clínico completo, escapado como HTML', () => {
    const contenido = correoDerivacion({ ...base, observacion: '<script>alert(1)</script> & control' });

    expect(contenido).toContain('<p><strong>Motivo:</strong> Cefalea con FC &lt; 60 lpm; descartar &lt;bradicardia sinusal&gt;</p>');
    expect(contenido).toContain('<p><strong>Observación:</strong> &lt;script&gt;alert(1)&lt;/script&gt; &amp; control</p>');
    expect(contenido).toContain('Carlos Rosero (Medicina General)');
    expect(contenido).not.toContain('<script>');
  });

  it('omite la observación vacía e indica Administración cuando no hay especialista de origen', () => {
    const contenido = correoDerivacion({ ...base, observacion: null, origen: null });

    expect(contenido).not.toContain('Observación');
    expect(contenido).toContain('<p><strong>Derivado por:</strong> Administración</p>');
  });
});
