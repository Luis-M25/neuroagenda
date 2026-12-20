import type { PrismaService } from '../../common/prisma.service';
import { actualizarConsultaConHistorial, consultarHistorialEnfermedadActual } from './historial-enfermedad-actual';

const fecha = new Date('2026-11-20T16:00:00Z');
const consulta = { id: 'consulta-de-prueba', updatedAt: fecha, enfermedadActual: 'Registro inicial' };

describe('Historial de enfermedad actual', () => {
  const updateMany = jest.fn();
  const create = jest.fn();
  const aggregate = jest.fn();
  const findMany = jest.fn();
  const db = { consultaHCE: { updateMany }, consultaVersion: { aggregate, create, findMany } };
  const transaccion = jest.fn(async (accion: (tx: typeof db) => Promise<void>) => accion(db));
  const prisma = { ...db, $transaction: transaccion } as unknown as PrismaService;

  beforeEach(() => {
    jest.clearAllMocks();
    updateMany.mockResolvedValue({ count: 1 });
    aggregate.mockResolvedValue({ _max: { version: 3 } });
  });

  it('archiva el texto previo y su autor en la misma transacción que guarda el nuevo', async () => {
    await actualizarConsultaConHistorial(prisma, consulta, { enfermedadActual: 'Registro actualizado' }, 'autor');
    expect(transaccion).toHaveBeenCalledTimes(1);
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: consulta.id, updatedAt: fecha, firmada: false, enfermedadActual: 'Registro inicial' },
      data: { enfermedadActual: 'Registro actualizado', updatedAt: expect.any(Date) },
    });
    expect(create).toHaveBeenCalledWith({ data: {
      consultaId: consulta.id,
      version: 4,
      snapshot: JSON.stringify({ enfermedadActual: 'Registro inicial' }),
      motivoCambio: 'ENFERMEDAD_ACTUAL',
      usuarioId: 'autor',
    } });
  });

  it('el primer guardado y los reintentos con el mismo texto no generan entradas', async () => {
    await actualizarConsultaConHistorial(prisma, { ...consulta, enfermedadActual: null }, { enfermedadActual: consulta.enfermedadActual }, 'autor');
    await actualizarConsultaConHistorial(prisma, consulta, { enfermedadActual: consulta.enfermedadActual }, 'autor');
    expect(updateMany).toHaveBeenCalledTimes(2);
    expect(transaccion).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });

  it('no agrega una versión si la consulta cambió o se cerró antes de guardar', async () => {
    updateMany.mockResolvedValue({ count: 0 });
    await expect(actualizarConsultaConHistorial(prisma, consulta, { enfermedadActual: 'Otro texto' }, 'autor'))
      .rejects.toThrow(/se cerró o cambió/);
    expect(create).not.toHaveBeenCalled();
  });

  it('devuelve solo el texto y la fecha de reemplazo para la consulta solicitada', async () => {
    findMany.mockResolvedValue([{ id: 'version', createdAt: fecha, snapshot: '{"enfermedadActual":"Registro inicial"}' }]);
    await expect(consultarHistorialEnfermedadActual(prisma, consulta.id)).resolves.toEqual([
      { id: 'version', reemplazadaEn: fecha, texto: 'Registro inicial' },
    ]);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { consultaId: consulta.id, motivoCambio: 'ENFERMEDAD_ACTUAL' },
      orderBy: { version: 'desc' },
    }));
  });
});
