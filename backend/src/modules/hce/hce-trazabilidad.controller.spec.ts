import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../../common/prisma.service';
import { HceTrazabilidadController } from './hce-trazabilidad.controller';

describe('Trazabilidad por registro clínico', () => {
  const creada = new Date('2026-12-01T14:00:00Z');
  const editada = new Date('2026-12-02T14:00:00Z');
  const filas = [{ id: 'alergia', createdAt: creada, updatedAt: editada, gravedad: 'GRAVE', tipo: 'MEDICAMENTO', descripcion: 'Dato ficticio' }];
  const consultaAlergias = jest.fn().mockImplementation(({ select }) => filas.map((fila) =>
    Object.fromEntries(Object.entries(fila).filter(([campo]) => select[campo]))));
  const usuario = { nombres: 'Autora', apellidos: 'Prueba', especialista: null, administracion: null };
  const base = {
    paciente: { findUnique: jest.fn().mockResolvedValue({ id: 'paciente' }) },
    alergia: { findMany: consultaAlergias },
    antecedente: { findMany: jest.fn().mockResolvedValue([
      { id: 'antecedente', createdAt: creada, updatedAt: null, registradoPorId: 'autora', activo: true },
    ]) },
    examenComplementario: { findMany: jest.fn().mockResolvedValue([{ id: 'examen', createdAt: creada, updatedAt: creada }]) },
    usuario: { findMany: jest.fn().mockResolvedValue([{ ...usuario, id: 'autora' }]) },
    consultaHCE: { findMany: jest.fn().mockImplementation(({ select }) => [{
      id: 'consulta', createdAt: creada, especialista: { nombres: 'Profesional', apellidos: 'Ficticio', especialidad: 'Neurología' },
      ...(select.motivoConsulta && { motivoConsulta: 'Motivo ficticio', enfermedadActual: 'Texto vigente' }),
    }]) },
    consultaVersion: { findMany: jest.fn().mockImplementation(({ select }) => [{
      id: 'version', consultaId: 'consulta', createdAt: editada, usuarioId: 'autora',
      ...(select.snapshot && { snapshot: JSON.stringify({ enfermedadActual: 'Texto anterior' }) }),
    }]) },
    auditoria: { findMany: jest.fn().mockResolvedValue([
      { entidad: 'Alergia', entidadId: 'alergia', accion: 'ACTUALIZAR_ALERGIA', createdAt: editada, usuario },
    ]) },
  };
  const prisma = { $transaction: (fn: (tx: typeof base) => unknown) => fn(base) } as unknown as PrismaService;
  const controller = new HceTrazabilidadController(prisma);

  it('muestra el dato clínico para Administración y conserva la distinción entre autor desconocido y sin actualizaciones', async () => {
    const resultado = await controller.consultar('paciente', 'ADMIN');
    // MEDICAMENTO era el valor por defecto: no se muestra.
    expect(resultado.alergias[0]).not.toHaveProperty('tipo');
    expect(resultado.alergias[0]).toMatchObject({
      gravedad: 'GRAVE', descripcion: 'Dato ficticio',
      registro: { fecha: creada, autor: null }, actualizacion: { fecha: editada, autor: 'Autora Prueba' },
    });
    expect(resultado.antecedentes[0]).toMatchObject({ registro: { autor: 'Autora Prueba' }, actualizacion: null });
    expect(resultado.antecedentes[0]).not.toHaveProperty('registradoPorId');
    expect(resultado.examenes[0].actualizacion).toBeNull();
    expect(resultado.consultas[0]).toMatchObject({
      profesional: 'Profesional Ficticio', motivoConsulta: 'Motivo ficticio',
      versiones: [{ autor: 'Autora Prueba', texto: 'Texto anterior', reemplazadaEn: editada }],
    });
  });

  it('omite el contenido clínico al consultar como Admisión y rechaza otros roles', async () => {
    const resultado = await controller.consultar('paciente', 'ADMISION');
    expect(resultado.clinico).toBe(false);
    expect(resultado.alergias[0]).not.toHaveProperty('descripcion');
    expect(resultado.alergias[0]).not.toHaveProperty('gravedad');
    expect(resultado.alergias[0].actualizacion?.autor).toBe('Autora Prueba');
    expect(resultado.consultas[0]).toMatchObject({ profesional: 'Profesional Ficticio', versiones: [{ autor: 'Autora Prueba' }] });
    expect(JSON.stringify(resultado.consultas)).not.toMatch(/Motivo ficticio|Texto vigente|Texto anterior/);
    await expect(controller.consultar('paciente', 'ESPECIALISTA')).rejects.toBeInstanceOf(ForbiddenException);
  });
});
