import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../../common/prisma.service';
import { emitirRecetaUnica } from './emision-receta';

describe('emitirRecetaUnica', () => {
  const datos = { consultaId: 'consulta', especialistaId: 'especialista', pacienteId: 'paciente' };

  function preparar() {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      receta: {
        findFirst: jest.fn().mockResolvedValue(null),
        aggregate: jest.fn().mockResolvedValue({ _max: { numeroReceta: 8 } }),
        create: jest.fn().mockResolvedValue({
          id: 'receta', items: [], paciente: { nombres: 'Ejemplo', apellidos: 'Ejemplo' },
          especialista: { nombres: 'Prueba' }, fecha: new Date('2026-12-13T12:00:00Z'),
        }),
        update: jest.fn().mockResolvedValue({ id: 'receta', firmada: true }),
      },
      firma: { create: jest.fn().mockResolvedValue({}) },
      consultaVersion: { aggregate: jest.fn().mockResolvedValue({ _max: { version: 1 } }), create: jest.fn() },
    };
    const transaction = jest.fn((operacion) => operacion(tx));
    const prisma = { $transaction: transaction } as unknown as PrismaService;
    return { prisma, tx };
  }

  it('bloquea la consulta antes de comprobar si ya hay receta firmada', async () => {
    const { prisma, tx } = preparar();
    tx.receta.findFirst.mockResolvedValue({ id: 'anterior' });
    const generarPdf = jest.fn();
    await expect(emitirRecetaUnica(prisma, datos, 'usuario', generarPdf)).rejects.toBeInstanceOf(ConflictException);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
    expect(tx.$queryRaw.mock.invocationCallOrder[1]).toBeLessThan(tx.receta.findFirst.mock.invocationCallOrder[0]);
    expect(tx.receta.create).not.toHaveBeenCalled();
    expect(generarPdf).not.toHaveBeenCalled();
  });

  it('solo confirma la emisión después de generar el PDF', async () => {
    const { prisma, tx } = preparar();
    const generarPdf = jest.fn().mockRejectedValue(new Error('Sin espacio'));
    await expect(emitirRecetaUnica(prisma, datos, 'usuario', generarPdf)).rejects.toThrow('Sin espacio');
    expect(tx.receta.update).not.toHaveBeenCalled();
    generarPdf.mockResolvedValue('/receta.pdf');
    await expect(emitirRecetaUnica(prisma, datos, 'usuario', generarPdf)).resolves.toMatchObject({ firmada: true });
    expect(tx.receta.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ firmada: true, archivoPdfUrl: '/receta.pdf' }),
    }));
    expect(tx.consultaVersion.create).toHaveBeenCalledWith({ data: expect.objectContaining({
      motivoCambio: 'RECETA_MEDICA:receta', snapshot: expect.stringContaining('"fecha":"2026-12-13"'),
    }) });
  });
});
