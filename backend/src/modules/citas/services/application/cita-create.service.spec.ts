import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { CitaCreateService } from './cita-create.service';
import { PrismaService } from '../../../../common/prisma.service';
import { AuditoriaService } from '../../../auditoria/auditoria.service';
import { CitaDomainService } from '../domain/cita-domain.service';

describe('CitaCreateService', () => {
  let service: CitaCreateService;
  let prisma: any;

  const dtoBase = {
    pacienteId: 'pac-1',
    especialistaId: 'esp-1',
    especialidad: 'NEUROLOGIA',
    fecha: '2099-12-10',
    horaInicio: '09:00',
    horaFin: '10:00',
    duracionMinutos: 60,
    lugar: 'Consultorio 1',
    motivo: 'Control',
  };

  beforeEach(async () => {
    prisma = {
      especialista: { findUnique: jest.fn().mockResolvedValue({ id: 'esp-1', estado: 'HABILITADO' }) },
      paciente: { findUnique: jest.fn().mockResolvedValue({ id: 'pac-1', bloqueado: false, telefono: '0999999999' }) },
      pasante: { findFirst: jest.fn() },
      confirmacionCita: { createMany: jest.fn() },
      cita: {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockImplementation(({ data }) => ({
          id: `cita-${data.fecha}`, ...data,
          paciente: { nombres: 'Ana', apellidos: 'Lopez', telefono: '0999999999' },
          especialista: data.especialistaId === 'esp-2'
            ? { nombres: 'Sara', apellidos: 'Paz' }
            : { nombres: 'Luis', apellidos: 'Mendez' },
        })),
        update: jest.fn(),
      },
      $transaction: jest.fn((fn: any) => fn(prisma)),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CitaCreateService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditoriaService, useValue: { registrar: jest.fn() } },
        {
          provide: CitaDomainService,
          useValue: { conflicts: { validarConflictos: jest.fn() }, recurrence: { generarCitasRecurrentes: jest.fn() } },
        },
      ],
    }).compile();

    service = module.get<CitaCreateService>(CitaCreateService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('exige EVALUACION cuando el paciente no tiene evaluaciones previas', async () => {
    await expect(service.create({ ...dtoBase, tipo: 'CONTROL' } as any, 'user-1'))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.cita.create).not.toHaveBeenCalled();
  });

  it('guarda un protocolo completo con un solo identificador y en una transacción', async () => {
    const citas = await service.crearProtocolo([
      { ...dtoBase, tipo: 'EVALUACION' } as any,
      { ...dtoBase, fecha: '2099-12-11', tipo: 'EVALUACION' } as any,
    ], 'user-1');

    expect(citas).toHaveLength(2);
    const [primera, segunda] = prisma.cita.create.mock.calls;
    expect(primera[0].data.protocoloId).toBeTruthy();
    expect(segunda[0].data.protocoloId).toBe(primera[0].data.protocoloId);
    expect(prisma.confirmacionCita.createMany).not.toHaveBeenCalled();
  });

  it('no crea un protocolo con pacientes distintos', async () => {
    await expect(service.crearProtocolo([
      { ...dtoBase, tipo: 'EVALUACION' } as any,
      { ...dtoBase, pacienteId: 'pac-2', tipo: 'EVALUACION' } as any,
    ], 'user-1')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('asigna un pasante activo vinculado al especialista', async () => {
    prisma.pasante.findFirst.mockResolvedValue({ id: 'pasante-1' });

    await service.create({ ...dtoBase, tipo: 'EVALUACION', atendidaPorId: 'pasante-1' }, 'user-1');

    expect(prisma.pasante.findFirst).toHaveBeenCalledWith({
      where: { id: 'pasante-1', especialistaId: 'esp-1', activo: true, especialista: { tienePasantes: true } },
      select: { id: true },
    });
    expect(prisma.cita.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ atendidaPorId: 'pasante-1' }),
    }));
  });

  it('rechaza el registro si el pasante no pertenece al especialista o no está activo', async () => {
    prisma.pasante.findFirst.mockResolvedValue(null);

    await expect(service.create({ ...dtoBase, tipo: 'EVALUACION', atendidaPorId: 'pasante-1' }, 'user-1'))
      .rejects.toThrow('Seleccione un pasante activo y habilitado para este especialista');
    expect(prisma.cita.create).not.toHaveBeenCalled();
  });

  it('encola WhatsApp en la transacción de la cita sin marcarlo como enviado', async () => {
    const cita = await service.create({ ...dtoBase, tipo: 'EVALUACION', notificarWhatsapp: true }, 'user-1');
    expect(cita.confirmaciones).toEqual({ whatsapp: 'PENDIENTE' });
    expect(prisma.confirmacionCita.createMany).toHaveBeenCalledWith({
      data: [{ citaId: cita.id, canal: 'WHATSAPP', estado: 'PENDIENTE' }],
    });
    expect(prisma.cita.update).not.toHaveBeenCalled();
  });

  it('encola los dos canales solicitados para cada cita', async () => {
    const confirmacion = { notificarWhatsapp: true, correoConfirmacion: 'paciente@example.test' };
    const citas = await service.crearProtocolo([
      { ...dtoBase, ...confirmacion, tipo: 'EVALUACION' },
      { ...dtoBase, ...confirmacion, fecha: '2099-12-11', tipo: 'EVALUACION', especialistaId: 'esp-2' },
    ], 'user-1');

    expect(prisma.confirmacionCita.createMany.mock.calls.map(([{ data }]: any[]) => data[0].citaId)).toEqual(citas.map(({ id }) => id));
    expect(prisma.confirmacionCita.createMany).toHaveBeenLastCalledWith({ data: [
      { citaId: citas[1].id, canal: 'WHATSAPP', estado: 'PENDIENTE' },
      { citaId: citas[1].id, canal: 'EMAIL', correoTemporal: 'paciente@example.test' },
    ] });
    expect(citas[0]).toMatchObject({ confirmaciones: { whatsapp: 'PENDIENTE', email: 'PENDIENTE' } });
    expect(prisma.cita.update).not.toHaveBeenCalled();
  });

  it('no notifica si el usuario no lo pidió', async () => {
    await service.create({ ...dtoBase, tipo: 'EVALUACION' } as any, 'user-1');
    expect(prisma.confirmacionCita.createMany).not.toHaveBeenCalled();
  });
});
