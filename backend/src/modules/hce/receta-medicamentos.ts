import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../../common/prisma.service';
import { RecetaItemDto } from './dto/hce-clinico.dto';
import { numeroALetras } from '../../common/utils/numero-a-letras';
import { medicamentoSelect, normalizarCantidad } from './medicamento-catalogo.datos';

export async function resolverMedicamentosReceta(prisma: PrismaService, items: RecetaItemDto[]) {
  const ids = items.flatMap((item) => item.catalogoId ? [item.catalogoId] : []);
  if (!ids.length) return items;

  const registros = await prisma.medicamentoCatalogo.findMany({
    where: { id: { in: ids }, activo: true },
    select: medicamentoSelect,
  });
  const catalogo = new Map(registros.map((registro) => [registro.id, registro]));
  return items.map((item) => {
    if (!item.catalogoId) return item;
    const registro = catalogo.get(item.catalogoId);
    if (!registro || registro.updatedAt.toISOString() !== item.catalogoVersion) {
      throw new ConflictException('El medicamento cambió o ya no está disponible. Recargue y selecciónelo de nuevo antes de firmar.');
    }
    const { medicamento, formaFarmaceutica, concentracion, via } = registro;
    const cantidad = normalizarCantidad(item.cantidad ?? '');
    return { ...item, medicamento, formaFarmaceutica, concentracion, via, cantidad, cantidadLetras: numeroALetras(cantidad), presentacion: undefined };
  });
}
