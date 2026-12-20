import { Prisma } from '../generated/prisma/client';
import { duplicadoEnCampo, esConflictoDeEscritura, esDuplicado } from './errores-prisma';
import { PrismaService } from './prisma.service';

// Fija la forma real de los errores de la base: si una actualización de Prisma la cambia,
// la agenda dejaría de responder 409 y devolvería 500.
describe('errores de Prisma contra PostgreSQL', () => {
  const prisma = new PrismaService();
  const prefijo = 'ErroresPrisma';
  const limpiar = () => prisma.especialidad.deleteMany({ where: { nombre: { startsWith: prefijo } } });

  beforeAll(limpiar);
  afterAll(async () => {
    await limpiar();
    await prisma.$disconnect();
  });

  it('identifica el campo de un registro duplicado', async () => {
    await prisma.especialidad.create({ data: { nombre: prefijo } });
    const error = await prisma.especialidad.create({ data: { nombre: prefijo } }).catch((e) => e);

    expect(esDuplicado(error)).toBe(true);
    expect(duplicadoEnCampo(error, 'nombre')).toBe(true);
    expect(duplicadoEnCampo(error, 'numeroIdentificacion')).toBe(false);
    expect(esConflictoDeEscritura(error)).toBe(false);
  });

  it('reconoce el conflicto entre dos transacciones serializables simultáneas', async () => {
    let leyeron = 0;
    let continuar: () => void;
    const ambasLeyeron = new Promise<void>((resolve) => { continuar = resolve; });
    const transaccion = (n: number) => prisma.$transaction(async (tx) => {
      await tx.especialidad.findMany({ where: { nombre: { startsWith: prefijo } } });
      if (++leyeron === 2) continuar();
      await ambasLeyeron;
      await tx.especialidad.create({ data: { nombre: `${prefijo} ${n}` } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    const resultados = await Promise.allSettled([transaccion(1), transaccion(2)]);
    const fallidas = resultados.filter((r) => r.status === 'rejected') as PromiseRejectedResult[];

    expect(fallidas).toHaveLength(1);
    expect(esConflictoDeEscritura(fallidas[0].reason)).toBe(true);
  });
});
