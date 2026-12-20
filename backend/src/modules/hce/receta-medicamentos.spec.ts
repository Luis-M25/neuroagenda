import type { PrismaService } from '../../common/prisma.service';
import { normalizarCantidad } from './medicamento-catalogo.datos';
import { resolverMedicamentosReceta } from './receta-medicamentos';

const actualizado = new Date('2026-11-30T12:00:00.000Z');
const registro = {
  id: 'med-1', medicamento: 'Medicamento de prueba', formaFarmaceutica: 'Gotas', concentracion: '10 mg/ml',
  via: 'Oral', cantidad: '2.5', activo: true, updatedAt: actualizado,
};

describe('Datos del medicamento en una receta', () => {
  const findMany = jest.fn();
  const prisma = { medicamentoCatalogo: { findMany } } as unknown as PrismaService;

  beforeEach(() => findMany.mockReset().mockResolvedValue([registro]));

  it('usa la cantidad de la receta y genera su equivalente en letras', async () => {
    const [item] = await resolverMedicamentosReceta(prisma, [{
      medicamento: registro.medicamento, catalogoId: registro.id, catalogoVersion: actualizado.toISOString(),
      cantidad: '3,5', dosis: 'Dosis de prueba',
    }]);
    expect(item).toMatchObject({ cantidad: '3.5', cantidadLetras: 'tres punto cinco', dosis: 'Dosis de prueba' });
  });

  it('pide confirmar de nuevo cuando la selección ya no coincide con el catálogo', async () => {
    await expect(resolverMedicamentosReceta(prisma, [{
      medicamento: registro.medicamento, catalogoId: registro.id, catalogoVersion: '2026-11-29T12:00:00.000Z',
    }])).rejects.toThrow('El medicamento cambió');
  });

  it('mantiene el ingreso manual y no consulta el catálogo', async () => {
    const items = [{ medicamento: 'Ingreso manual', cantidad: '5', cantidadLetras: 'cinco' }];
    await expect(resolverMedicamentosReceta(prisma, items)).resolves.toEqual(items);
    expect(findMany).not.toHaveBeenCalled();
  });

  it.each(['', '0', '-2', '2 cajas'])('rechaza la cantidad no válida %j', (cantidad) => {
    expect(() => normalizarCantidad(cantidad)).toThrow('cantidad numérica mayor que cero');
  });
});
