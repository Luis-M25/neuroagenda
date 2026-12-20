import { BadRequestException, Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { MODULOS_HCE, MODULOS_OBLIGATORIOS, MODULO_DIAGNOSTICO, MODULO_DISCUSION_ANTERIOR, momentoModuloNuevo } from './modulos-hce';
import { bloquesEvaluacion } from './evaluacion-especializada.campos';

const PLANTILLA_GLOBAL = 1;
const obligatorios = new Set<string>(MODULOS_OBLIGATORIOS);
const MODULOS_INICIALES = [
  'alergias', 'habitos', 'historial_enfermedad', 'evaluacion', 'examenes',
  'ocupacion_escolaridad', 'antecedentes_escritura',
];
const modulosAnteriores = new Set(bloquesEvaluacion.map(({ modulo }) => modulo));

function fijarModulosObligatorios(modulos: string[]) {
  return [...new Set([...MODULOS_OBLIGATORIOS, ...modulos.map((modulo) =>
    modulosAnteriores.has(modulo) ? 'antecedentes_escritura' : modulo === MODULO_DISCUSION_ANTERIOR ? MODULO_DIAGNOSTICO : modulo)])];
}

function obtenerModulos(seleccion: string[]) {
  const posiciones = new Map(seleccion.map((modulo, indice) => [modulo, indice]));
  return MODULOS_HCE.map(({ key, label, orden }) => ({
    modulo: key,
    label,
    habilitado: posiciones.has(key),
    orden: posiciones.get(key) ?? seleccion.length + orden,
    momento: momentoModuloNuevo(key),
    obligatorio: obligatorios.has(key),
  })).sort((a, b) => a.orden - b.orden);
}

@Injectable()
export class PlantillaModulosHceService {
  constructor(private readonly prisma: PrismaService) {}

  private async seleccion(db: Pick<Prisma.TransactionClient, 'plantillaModulosHCE'>) {
    const plantilla = await db.plantillaModulosHCE.findUnique({ where: { id: PLANTILLA_GLOBAL } });
    return fijarModulosObligatorios(plantilla?.modulos ?? MODULOS_INICIALES);
  }

  async consultar() {
    return obtenerModulos(await this.seleccion(this.prisma));
  }

  async guardar(modulos: string[]) {
    const disponibles = new Set(MODULOS_HCE.map(({ key }) => key));
    if (modulos.some((modulo) => !disponibles.has(modulo) && !modulosAnteriores.has(modulo) && modulo !== MODULO_DISCUSION_ANTERIOR)) {
      throw new BadRequestException('La plantilla contiene módulos HC desconocidos');
    }
    const seleccion = fijarModulosObligatorios(modulos);
    const plantilla = await this.prisma.plantillaModulosHCE.upsert({
      where: { id: PLANTILLA_GLOBAL },
      create: { id: PLANTILLA_GLOBAL, modulos: seleccion },
      update: { modulos: seleccion },
    });
    return obtenerModulos(plantilla.modulos);
  }

  async copiar(tx: Prisma.TransactionClient, especialidad: string) {
    const modulos = obtenerModulos(await this.seleccion(tx));
    await tx.especialidadModuloHCE.createMany({
      data: modulos.map(({ modulo, habilitado, orden, momento }) => ({
        especialidad, modulo, habilitado, orden, momento,
      })),
      skipDuplicates: true,
    });
  }
}
