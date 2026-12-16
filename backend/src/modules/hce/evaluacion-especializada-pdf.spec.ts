import type { Antecedente } from '../../generated/prisma/client';
import { imprimirAntecedentes, imprimirEvaluacionEspecializada } from './evaluacion-especializada-pdf';
import * as pdf from './optometry-pdf.utils';

describe('Evaluación especializada en el PDF de HCE', () => {
  const flow = {} as pdf.PdfFlow;
  afterEach(() => jest.restoreAllMocks());

  it('conserva categoría y parentesco de antecedentes, incluidos registros familiares antiguos', () => {
    jest.spyOn(pdf, 'flowSection').mockImplementation(() => {});
    jest.spyOn(pdf, 'flowParagraph').mockImplementation(() => {});
    const tabla = jest.spyOn(pdf, 'flowTable').mockImplementation(() => {});

    imprimirAntecedentes(flow, [{
      ambito: 'PERSONAL', tipo: 'FAMILIAR', categoria: 'DIABETES', parentesco: 'Madre', descripcion: 'Ejemplo',
    } as Antecedente]);

    expect(tabla).toHaveBeenCalledTimes(1);
    expect(tabla.mock.calls[0][2][0]).toEqual(['Diabetes', 'Ejemplo', 'Madre', '—', '']);
  });

  it('imprime los datos del desarrollo y la historia familiar existente sin duplicarlos', () => {
    const seccion = jest.spyOn(pdf, 'flowSection').mockImplementation(() => {});
    const parrafo = jest.spyOn(pdf, 'flowParagraph').mockImplementation(() => {});
    imprimirEvaluacionEspecializada(flow, {
      historiaFamiliar: { trasfondoCultural: 'Dato anterior' },
      evaluacionEspecializada: { datos: { apgar: '8/9', escuelas: 'Escuela ficticia', sintomas: '' } },
    });
    expect(seccion.mock.calls.map(([, titulo]) => titulo)).toEqual(['Historia perinatal', 'Historial educativo', 'Historia familiar']);
    expect(parrafo.mock.calls.map(([, texto]) => texto)).toEqual([
      'Calificaciones de Apgar: 8/9', 'Escuelas o instituciones: Escuela ficticia', 'Trasfondo cultural: Dato anterior',
    ]);
  });
});
