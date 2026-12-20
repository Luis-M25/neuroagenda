import { BadRequestException } from '@nestjs/common';
import { crearValidacionGlobal } from '../../common/pipes/validacion-global';
import { UpdateConsultaDto } from './dto/hce.dto';
import { validarRegionesExamen } from './examen-fisico';
import { hcExamenFisicoSection } from './examen-fisico-pdf';
import { flowParagraph, flowTable } from './optometry-pdf.utils';

jest.mock('./optometry-pdf.utils', () => ({
  ...jest.requireActual('./optometry-pdf.utils'),
  flowSection: jest.fn(), flowParagraph: jest.fn(), flowTable: jest.fn(),
}));

const fila = { region: 'Abdomen', conPatologia: true, descripcion: 'Dolor a la palpación' };

describe('examen físico por regiones', () => {
  beforeEach(() => jest.clearAllMocks());

  const validar = (cuerpo: unknown) => crearValidacionGlobal().transform(cuerpo, { type: 'body', metatype: UpdateConsultaDto });

  it('valida la lista que envía el formulario y rechaza el formato anterior', async () => {
    await expect(validar({ efRegiones: [fila, { region: 'Oídos', conPatologia: false, descripcion: '' }] })).resolves.toBeDefined();
    await expect(validar({ efRegiones: [] })).resolves.toBeDefined();
    for (const malo of [
      { efRegiones: [fila, fila] },
      { efRegiones: [{ ...fila, region: 'Rodilla' }] },
      { efRegiones: [{ ...fila, conPatologia: 'ALTERADO' }] },
      { efRegiones: [{ region: 'Abdomen', descripcion: '' }] },
      { efRegiones: [{ ...fila, extra: 1 }] },
      { efRegiones: ['Abdomen'] },
      { efEstadoGeneral: 'NORMAL' },
    ]) {
      await expect(validar(malo)).rejects.toBeInstanceOf(BadRequestException);
    }
  });

  it('conserva lo trasladado pero no permite crear regiones anteriores ni sin calificar', () => {
    const trasladadas = [{ region: 'General', conPatologia: null, descripcion: 'Afebril' }];
    expect(validarRegionesExamen([...trasladadas, fila], trasladadas)).toEqual([...trasladadas, fila]);
    expect(() => validarRegionesExamen(trasladadas, [])).toThrow('ya no se puede agregar');
    expect(() => validarRegionesExamen([{ ...fila, conPatologia: null }], [fila])).toThrow('con patología o sin patología');
    expect(() => validarRegionesExamen([], [fila])).toThrow('no se pueden eliminar');
  });

  it('imprime las regiones registradas en el PDF', () => {
    hcExamenFisicoSection({} as never, { efRegiones: [fila, { region: 'General', conPatologia: null, descripcion: 'Afebril' }] });
    expect(jest.mocked(flowTable).mock.calls[0][2]).toEqual([
      ['Abdomen', 'Con patología', 'Dolor a la palpación'],
      ['General', 'Sin calificar', 'Afebril'],
    ]);
  });

  it('indica que no se evaluó cuando la lista está vacía', () => {
    hcExamenFisicoSection({} as never, { efRegiones: [] });
    expect(flowTable).not.toHaveBeenCalled();
    expect(jest.mocked(flowParagraph).mock.calls[0][1]).toBe('Examen físico no evaluado.');
  });

  it('regenera una copia firmada anterior con lo que se firmó', () => {
    hcExamenFisicoSection({} as never, { efAbdomen: 'ALTERADO', efObsAbdomen: 'Blando' });
    expect(jest.mocked(flowTable).mock.calls[0][2]).toContainEqual(['Abdomen', 'Alterado', 'Blando']);
  });
});
