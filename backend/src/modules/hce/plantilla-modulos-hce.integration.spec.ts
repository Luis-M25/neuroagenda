import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../common/prisma.service';
import { EspecialidadesService } from '../especialidades/especialidades.service';
import { PlantillaModulosHceService } from './plantilla-modulos-hce.service';

describe('Plantilla HC para especialidades nuevas', () => {
  const prisma = new PrismaService();

  afterAll(() => prisma.$disconnect());

  it('copia los módulos y el orden al crear; cambiar la plantilla no altera especialidades previas', async () => {
    const nombre = `test-plantilla-${randomUUID()}`;
    const nueva = `${nombre}-sin-examenes`;
    const previa = await prisma.plantillaModulosHCE.findUnique({ where: { id: 1 } });
    const plantilla = new PlantillaModulosHceService(prisma);
    const especialidades = new EspecialidadesService(prisma, plantilla);
    const modulosDe = (especialidad: string) => prisma.especialidadModuloHCE.findMany({
      where: { especialidad, habilitado: true },
      orderBy: { orden: 'asc' },
      select: { modulo: true, momento: true },
    });

    try {
      await plantilla.guardar(['consulta', 'historial_enfermedad', 'evaluacion', 'examenes']);
      await especialidades.create({ nombre });
      await plantilla.guardar([]);
      await especialidades.create({ nombre: nueva });

      expect(await modulosDe(nombre)).toEqual([
        { modulo: 'antecedentes', momento: 'SIEMPRE' },
        { modulo: 'consulta', momento: 'SIEMPRE' },
        { modulo: 'historial_enfermedad', momento: 'PRIMERA_VEZ' },
        { modulo: 'evaluacion', momento: 'SUBSECUENTE' },
        { modulo: 'examenes', momento: 'SIEMPRE' },
      ]);
      expect(await modulosDe(nueva)).toEqual([
        { modulo: 'antecedentes', momento: 'SIEMPRE' },
        { modulo: 'consulta', momento: 'SIEMPRE' },
      ]);
      await expect(plantilla.guardar(['modulo-inexistente'])).rejects.toThrow('módulos HC desconocidos');
    } finally {
      const filtro = { in: [nombre, nueva] };
      await prisma.especialidadModuloHCE.deleteMany({ where: { especialidad: filtro } });
      await prisma.especialidad.deleteMany({ where: { nombre: filtro } });
      if (previa) await prisma.plantillaModulosHCE.update({ where: { id: 1 }, data: { modulos: previa.modulos } });
      else await prisma.plantillaModulosHCE.deleteMany({ where: { id: 1 } });
    }
  });
});
