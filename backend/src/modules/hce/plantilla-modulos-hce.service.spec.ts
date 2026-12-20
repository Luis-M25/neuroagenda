import type { Prisma } from '../../generated/prisma/client';
import type { PrismaService } from '../../common/prisma.service';
import { PlantillaModulosHceService } from './plantilla-modulos-hce.service';

describe('Módulos obligatorios de HC por defecto', () => {
  const findUnique = jest.fn();
  const upsert = jest.fn();
  const createMany = jest.fn();
  const db = {
    plantillaModulosHCE: { findUnique, upsert },
    especialidadModuloHCE: { createMany },
  };
  const servicio = new PlantillaModulosHceService(db as unknown as PrismaService);

  beforeEach(() => jest.resetAllMocks());

  it.each([null, { modulos: ['alergias', 'consulta', 'habitos'] }])('corrige el orden al consultar la plantilla %j', async (plantilla) => {
    findUnique.mockResolvedValue(plantilla);
    const modulos = await servicio.consultar();
    expect(modulos.slice(0, 3)).toMatchObject([
      { modulo: 'antecedentes', orden: 0, habilitado: true, obligatorio: true },
      { modulo: 'consulta', orden: 1, habilitado: true, obligatorio: true },
      { modulo: 'alergias', orden: 2, habilitado: true, obligatorio: false },
    ]);
  });

  it('mantiene el orden de los opcionales al guardar una selección que omite o mueve los obligatorios', async () => {
    const seleccion = ['antecedentes', 'consulta', 'habitos', 'alergias'];
    upsert.mockResolvedValue({ modulos: seleccion });
    await servicio.guardar(['habitos', 'alergias', 'antecedentes']);
    expect(upsert).toHaveBeenCalledWith({
      where: { id: 1 },
      create: { id: 1, modulos: seleccion },
      update: { modulos: seleccion },
    });
  });

  it('copia ambos módulos en orden incluso si no estaban en la plantilla guardada', async () => {
    findUnique.mockResolvedValue({ modulos: ['examenes'] });
    await servicio.copiar(db as unknown as Prisma.TransactionClient, 'Especialidad nueva');
    const [parametros] = createMany.mock.calls[0];
    expect(parametros.data.slice(0, 3)).toEqual([
      { especialidad: 'Especialidad nueva', modulo: 'antecedentes', orden: 0, habilitado: true, momento: 'SIEMPRE' },
      { especialidad: 'Especialidad nueva', modulo: 'consulta', orden: 1, habilitado: true, momento: 'SIEMPRE' },
      { especialidad: 'Especialidad nueva', modulo: 'examenes', orden: 2, habilitado: true, momento: 'SIEMPRE' },
    ]);
  });

  it('consolida una plantilla heredada en una sola fila de escritura', async () => {
    findUnique.mockResolvedValue({ modulos: [
      'evaluacion_especializada_medicos', 'examenes', 'evaluacion_especializada_vocales',
    ] });
    const modulos = await servicio.consultar();
    expect(modulos.filter(({ habilitado }) => habilitado).map(({ modulo }) => modulo))
      .toEqual(['antecedentes', 'consulta', 'antecedentes_escritura', 'examenes']);
    expect(modulos.some(({ modulo }) => modulo.startsWith('evaluacion_especializada_'))).toBe(false);
  });
});
