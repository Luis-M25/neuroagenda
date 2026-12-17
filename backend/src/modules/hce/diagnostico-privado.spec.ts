import { seccionesAdicionales } from './historia-clinica-pdf.secciones';
import { flowParagraph } from './optometry-pdf.utils';

jest.mock('./optometry-pdf.utils', () => ({
  ...jest.requireActual('./optometry-pdf.utils'), flowSection: jest.fn(), flowParagraph: jest.fn(),
}));

describe('PDF de la consulta - diagnóstico clínico privado', () => {
  it('imprime la discusión sin el diagnóstico clínico ni su copia en recetas anteriores', () => {
    seccionesAdicionales({} as never, {
      discusionDiagnostica: { diagnosticoClinico: 'PRIVADO', discusionGeneral: 'COMPARTIDA' },
      recetas: [{ numeroReceta: 1, fecha: new Date(), diagnostico: 'CIE-10: F41; Discusión diagnóstica: PRIVADO', items: [] }],
    } as never);

    const texto = jest.mocked(flowParagraph).mock.calls.map((llamada) => llamada[1]).join('\n');
    expect(texto).toContain('Discusión general: COMPARTIDA');
    expect(texto).toContain('Diagnóstico: CIE-10: F41');
    expect(texto).not.toContain('PRIVADO');
  });
});
