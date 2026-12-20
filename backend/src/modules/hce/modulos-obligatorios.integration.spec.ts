import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../common/prisma.service';
import { HceService } from './hce.service';

describe('Módulos fijos en especialidades existentes', () => {
  const prisma = new PrismaService();
  const servicio = new HceService(prisma, {} as never, {} as never);
  const especialidad = `test-modulos-fijos-${randomUUID()}`;

  afterAll(async () => {
    try {
      await prisma.especialidadModuloHCE.deleteMany({ where: { especialidad } });
      await prisma.especialidad.deleteMany({ where: { nombre: especialidad } });
    } finally {
      await prisma.$disconnect();
    }
  });

  it('aplica el bloque fijo a la configuración anterior y permite mover los módulos opcionales', async () => {
    await prisma.especialidad.create({ data: { nombre: especialidad } });
    await prisma.especialidadModuloHCE.createMany({
      data: [
        { especialidad, modulo: 'consulta', orden: 25, habilitado: false, momento: 'SUBSECUENTE' },
        { especialidad, modulo: 'examenes', orden: 0, habilitado: true },
        { especialidad, modulo: 'habitos', orden: 1, habilitado: true },
      ],
    });

    const fijos = [
      { modulo: 'antecedentes', orden: 0, habilitado: true, obligatorio: true, momento: 'SIEMPRE' },
      { modulo: 'consulta', orden: 1, habilitado: true, obligatorio: true, momento: 'SIEMPRE' },
    ];
    const lista = await servicio.getEspecialidadesModulos();
    const actual = lista.find((item) => item.especialidad === especialidad)!.modulos;
    expect(actual.slice(0, 2)).toMatchObject(fijos);
    expect(actual.filter((m) => m.habilitado).map((m) => m.modulo))
      .toEqual(['antecedentes', 'consulta', 'examenes', 'habitos', 'antecedentes_escritura']);

    const guardados = await servicio.updateModulos(especialidad, {
      modulos: [
        { modulo: 'consulta', orden: 99, habilitado: false },
        { modulo: 'habitos', orden: 2, habilitado: true },
        { modulo: 'examenes', orden: 3, habilitado: true },
      ],
    });
    expect(guardados.slice(0, 2)).toMatchObject(fijos);
    expect(guardados.findIndex((m) => m.modulo === 'habitos')).toBeLessThan(guardados.findIndex((m) => m.modulo === 'examenes'));
    expect(await prisma.especialidadModuloHCE.findMany({
      where: { especialidad, modulo: { in: ['antecedentes', 'consulta'] } },
      orderBy: { orden: 'asc' },
    })).toMatchObject(fijos.map(({ obligatorio, ...modulo }) => modulo));
  });
});
