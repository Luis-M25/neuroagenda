import { BadRequestException, ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PDFDocument } from '@cantoo/pdf-lib';
import { RolesGuard } from '../../common/guards/roles.guard';
import type { PrismaService } from '../../common/prisma.service';
import type { HceService } from '../hce/hce.service';
import { DiagnosticosPacienteService } from './diagnosticos-paciente.service';
import { ReportesController } from './reportes.controller';

describe('Reporte de diagnósticos por paciente', () => {
  const count = jest.fn();
  const findMany = jest.fn();
  const findUnique = jest.fn();
  const groupBy = jest.fn();
  const queryRaw = jest.fn();
  const prisma = {
    diagnostico: { count, findMany, groupBy },
    paciente: { findUnique },
    $queryRaw: queryRaw,
    $transaction: jest.fn((queries) => Promise.all(queries)),
  };
  const catalogo = { getDiagnosticosCatalog: (sistema: string) => sistema === 'CIE10' ? [{ codigo: 'Z00', descripcion: 'Examen general' }] : [] };
  const servicio = new DiagnosticosPacienteService(prisma as unknown as PrismaService, catalogo as HceService);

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

  it('agrupa códigos anteriores y actuales por sistema y muestra nombres del catálogo', async () => {
    groupBy.mockResolvedValue([
      { sistema: 'CIE10', codigo: 'z00', codigoCIE10: '' },
      { sistema: 'CIE10', codigo: null, codigoCIE10: 'Z00' },
      { sistema: 'DSM5', codigo: 'Z00', codigoCIE10: '' },
      { sistema: 'CIE10', codigo: null, codigoCIE10: '' },
    ]);
    await expect(servicio.listarCodigos({ fechaInicio: '2026-12-01', fechaFin: '2026-12-03' })).resolves.toEqual([
      { sistema: 'CIE10', codigo: 'Z00', nombre: 'Examen general' },
      { sistema: 'DSM5', codigo: 'Z00', nombre: null },
    ]);
  });

  it.each([[100, 25, 25], [0, 0, 0]])('calcula el porcentaje del período (%i) antes de paginar', async (totalPeriodo, total, porcentaje) => {
    queryRaw.mockResolvedValue([{ totalPeriodo, total, items: [] }]);
    await expect(servicio.consultarPacientesPorDiagnostico({
      fechaInicio: '2026-12-01', fechaFin: '2026-12-03', sistema: 'CIE10', codigo: 'Z00', page: 2, limit: 10,
    })).resolves.toEqual({ totalPeriodo, total, porcentaje, items: [], page: 2, limit: 10 });
    expect(queryRaw).toHaveBeenCalledWith(expect.objectContaining({
      values: ['2026-12-01T05:00:00.000Z', '2026-12-04T05:00:00.000Z', 'CIE10', 'Z00', 10, 10],
    }));
  });

  it('separa los conteos del resumen y mantiene los límites de Ecuador', async () => {
    const grupo = { sistema: null, codigo: null, especialidad: null, estado: null, esTotal: false, esBase: false };
    queryRaw.mockResolvedValue([
      { ...grupo, sistema: 'DSM5', codigo: 'Z00', pacientes: 1 },
      { ...grupo, sistema: 'CIE10', codigo: 'Z00', pacientes: 2 },
      { ...grupo, especialidad: 'Neurología', pacientes: 2 },
      { ...grupo, estado: 'DEFINITIVO', pacientes: 2 },
      { ...grupo, esTotal: true, pacientes: 2 },
      { ...grupo, esBase: true, pacientes: 3 },
    ]);
    await expect(servicio.resumir({ fechaInicio: '2026-12-01', fechaFin: '2026-12-03' })).resolves.toEqual({
      totalPeriodo: 3,
      totalCoincidencias: 2,
      diagnosticos: [
        { sistema: 'CIE10', codigo: 'Z00', nombre: 'Examen general', pacientes: 2 },
        { sistema: 'DSM5', codigo: 'Z00', nombre: null, pacientes: 1 },
      ],
      especialidades: [{ nombre: 'Neurología', pacientes: 2 }],
      estados: [{ nombre: 'DEFINITIVO', pacientes: 2 }],
    });
    expect(queryRaw).toHaveBeenCalledWith(expect.objectContaining({
      values: ['2026-12-01T05:00:00.000Z', '2026-12-04T05:00:00.000Z'],
    }));
  });

  it('aplica los mismos parámetros al resumen y al listado, incluidos estado y firma', async () => {
    const filtros = {
      fechaInicio: '2026-12-01', fechaFin: '2026-12-03', sistemaFiltro: 'DSM5', sistema: 'DSM5', codigo: 'Z00',
      especialidad: 'Neurología', especialistaId: 'esp-1', estado: 'DEFINITIVO', firma: 'SIN_FIRMAR',
    } as const;
    queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ totalPeriodo: 0, total: 0, items: [] }]);
    await servicio.resumir(filtros);
    await servicio.consultarPacientesPorDiagnostico({ ...filtros, page: 1, limit: 50 });
    expect(queryRaw.mock.calls[0][0].values).toEqual([
      '2026-12-01T05:00:00.000Z', '2026-12-04T05:00:00.000Z',
      'Neurología', 'esp-1', 'DSM5', 'DEFINITIVO', false, 'DSM5', 'Z00',
    ]);
    expect(queryRaw.mock.calls[1][0].values.slice(0, -2)).toEqual(queryRaw.mock.calls[0][0].values);
  });

  it('rechaza un código sin sistema o con un sistema incompatible', async () => {
    const fechas = { fechaInicio: '2026-12-01', fechaFin: '2026-12-03' };
    await expect(servicio.resumir({ ...fechas, codigo: 'Z00' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.resumir({ ...fechas, codigo: 'Z00', sistema: 'DSM5', sistemaFiltro: 'CIE10' }))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it.each(['getCodigosDiagnosticos', 'getOpcionesDiagnosticos', 'getPacientesPorDiagnostico', 'getResumenDiagnosticos'] as const)('conserva los roles del reporte clínico en %s', (metodo) => {
    const guard = new RolesGuard(new Reflector());
    const contexto = (rol: string) => ({
      getHandler: () => ReportesController.prototype[metodo],
      getClass: () => ReportesController,
      switchToHttp: () => ({ getRequest: () => ({ user: { rol } }) }),
    }) as unknown as ExecutionContext;
    expect(() => guard.canActivate(contexto('ADMISION'))).toThrow(ForbiddenException);
    expect(() => guard.canActivate(contexto('ESPECIALISTA'))).toThrow(ForbiddenException);
    expect(guard.canActivate(contexto('ADMISION_PRINCIPAL'))).toBe(true);
    expect(guard.canActivate(contexto('AUDITOR'))).toBe(true);
    expect(guard.canActivate(contexto('ADMIN'))).toBe(true);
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
