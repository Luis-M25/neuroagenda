import { BadRequestException } from '@nestjs/common';
import { PDFDocument } from 'pdf-lib';
import type { PrismaService } from '../../common/prisma.service';
import { DiagnosticosPacienteService } from './diagnosticos-paciente.service';

describe('Reporte de diagnósticos por paciente', () => {
  const count = jest.fn();
  const findMany = jest.fn();
  const findUnique = jest.fn();
  const prisma = { diagnostico: { count, findMany }, paciente: { findUnique }, $transaction: jest.fn((queries) => Promise.all(queries)) };
  const servicio = new DiagnosticosPacienteService(prisma as unknown as PrismaService);

  beforeEach(() => jest.clearAllMocks());

  it('consulta exclusivamente los diagnósticos activos del paciente, con fechas inclusivas de Ecuador y paginación', async () => {
    const fecha = new Date('2026-12-04T04:59:59.999Z');
    count.mockResolvedValue(52);
    findMany.mockResolvedValue([{
      id: 'diagnostico-prueba', createdAt: fecha, codigoCIE10: 'Z00', codigo: null, sistema: null,
      descripcion: 'Descripción de prueba', estado: 'DEFINITIVO', tipo: 'PRINCIPAL',
      consulta: {
        firmada: false, cita: { especialidad: 'Especialidad de la cita' },
        especialista: { nombres: 'Ana', apellidos: 'Prueba', especialidad: 'Especialidad actual' },
      },
    }]);

    const resultado = await servicio.consultar('paciente-prueba', {
      fechaInicio: '2026-12-01', fechaFin: '2026-12-03', page: 2, limit: 50,
    });
    const where = {
      consulta: { pacienteId: 'paciente-prueba' }, activo: true,
      createdAt: { gte: new Date('2026-12-01T05:00:00Z'), lt: new Date('2026-12-04T05:00:00Z') },
    };
    expect(count).toHaveBeenCalledWith({ where });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where, skip: 50, take: 50, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    }));
    expect(resultado).toMatchObject({
      total: 52, page: 2, items: [{
        codigo: 'Z00', sistema: 'CIE10', fecha, firmada: false, especialidad: 'Especialidad de la cita',
      }],
    });
  });

  it('no consulta la base cuando las fechas están invertidas', async () => {
    await expect(servicio.consultar('paciente-prueba', {
      fechaInicio: '2026-12-03', fechaFin: '2026-12-01', page: 1, limit: 50,
    })).rejects.toBeInstanceOf(BadRequestException);
    expect(findMany).not.toHaveBeenCalled();
  });

  it.each([false, true])('genera el PDF institucional de todas las coincidencias; paciente individual: %p', async (individual) => {
    const paciente = { id: 'prueba', nombres: 'Paciente', apellidos: 'Prueba', numeroIdentificacion: 'TEST01' };
    findUnique.mockResolvedValue(paciente);
    findMany.mockResolvedValue(Array.from({ length: 51 }, (_, indice) => ({
      id: `diagnostico-${indice}`, createdAt: new Date('2026-12-04T04:59:59.999Z'),
      codigoCIE10: 'Z00', descripcion: 'Descripción de prueba', estado: 'DEFINITIVO', tipo: 'PRINCIPAL',
      consulta: {
        firmada: true, cita: null, paciente: individual || indice < 26 ? paciente : { ...paciente, id: 'otro', apellidos: 'Segundo' },
        especialista: { nombres: 'Ana', apellidos: 'Prueba', especialidad: 'Especialidad de prueba' },
      },
    })));

    const resultado = await servicio.generarPdf({
      fechaInicio: '2026-12-01', fechaFin: '2026-12-03', ...(individual ? { pacienteId: paciente.id } : {}),
    });
    const argumentos = findMany.mock.calls[0][0];
    expect(argumentos.orderBy).toEqual([{ createdAt: 'asc' }, { id: 'asc' }]);
    expect(argumentos).not.toHaveProperty('take');
    expect(argumentos).not.toHaveProperty('skip');
    expect(argumentos.where).toEqual({
      activo: true, createdAt: { gte: new Date('2026-12-01T05:00:00Z'), lt: new Date('2026-12-04T05:00:00Z') },
      ...(individual ? { consulta: { pacienteId: paciente.id } } : {}),
    });
    expect(resultado).toMatchObject({ total: 51, pacientes: individual ? 1 : 2 });
    expect(resultado.filename).toBe(`Diagnosticos_${individual ? 'TEST01' : 'todos'}_2026-12-01_2026-12-03.pdf`);
    expect((await PDFDocument.load(resultado.buffer)).getPageCount()).toBeGreaterThan(1);
  });
});
