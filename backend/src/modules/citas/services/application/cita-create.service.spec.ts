import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { CitaCreateService } from './cita-create.service';
import { PrismaService } from '../../../../common/prisma.service';
import { AuditoriaService } from '../../../auditoria/auditoria.service';
import { CitaDomainService } from '../domain/cita-domain.service';
import { NotificationDispatcher } from '../../../notificaciones/dispatcher/notification-dispatcher.service';

describe('CitaCreateService', () => {
  let service: CitaCreateService;
  let prisma: any;
  let notificaciones: { dispatchConfirmacion: jest.Mock };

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
      paciente: { findUnique: jest.fn().mockResolvedValue({ id: 'pac-1', bloqueado: false }) },
      horarioEspecialista: { findMany: jest.fn().mockResolvedValue([{ horaInicio: '08:00', horaFin: '17:00' }]) },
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
    notificaciones = { dispatchConfirmacion: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CitaCreateService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditoriaService, useValue: { registrar: jest.fn() } },
        {
          provide: CitaDomainService,
          useValue: { conflicts: { validarConflictos: jest.fn() }, recurrence: { generarCitasRecurrentes: jest.fn() } },
        },
        { provide: NotificationDispatcher, useValue: notificaciones },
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
    expect(notificaciones.dispatchConfirmacion).not.toHaveBeenCalled();
  });

  it('no crea un protocolo con pacientes distintos', async () => {
    await expect(service.crearProtocolo([
      { ...dtoBase, tipo: 'EVALUACION' } as any,
      { ...dtoBase, pacienteId: 'pac-2', tipo: 'EVALUACION' } as any,
    ], 'user-1')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('envía WhatsApp al número normalizado y marca la cita cuando el proveedor la acepta', async () => {
    notificaciones.dispatchConfirmacion.mockResolvedValue({ whatsapp: 'ACEPTADA' });

    await service.create({ ...dtoBase, tipo: 'EVALUACION', notificarWhatsapp: true } as any, 'user-1');

    expect(notificaciones.dispatchConfirmacion).toHaveBeenCalledWith(
      { whatsapp: '+593999999999', email: undefined },
      expect.objectContaining({ paciente: 'Ana Lopez', especialidad: 'NEUROLOGIA' }),
    );
    expect(prisma.cita.update).toHaveBeenCalledWith({
      where: { id: expect.stringContaining('cita-') },
      data: { whatsappEnviado: true },
    });
  });

  it('usa el especialista de cada cita y no marca como enviado un WhatsApp simulado', async () => {
    notificaciones.dispatchConfirmacion.mockResolvedValue({ whatsapp: 'SIMULADA', email: 'ACEPTADA' });
    const confirmacion = { notificarWhatsapp: true, correoConfirmacion: 'paciente@example.test' };
    const citas = await service.crearProtocolo([
      { ...dtoBase, ...confirmacion, tipo: 'EVALUACION' },
      { ...dtoBase, ...confirmacion, fecha: '2099-12-11', tipo: 'EVALUACION', especialistaId: 'esp-2' },
    ], 'user-1');

    expect(notificaciones.dispatchConfirmacion).toHaveBeenNthCalledWith(1, expect.objectContaining({
      email: 'paciente@example.test',
    }), expect.objectContaining({ especialista: 'Luis Mendez' }));
    expect(notificaciones.dispatchConfirmacion).toHaveBeenNthCalledWith(2, expect.anything(), expect.objectContaining({
      especialista: 'Sara Paz', fecha: '2099-12-11',
    }));
    expect(citas[0]).toMatchObject({ confirmaciones: { whatsapp: 'SIMULADA', email: 'ACEPTADA' } });
    expect(prisma.cita.update).not.toHaveBeenCalled();
  });

  it('no notifica si el usuario no lo pidió', async () => {
    await service.create({ ...dtoBase, tipo: 'EVALUACION' } as any, 'user-1');
    expect(notificaciones.dispatchConfirmacion).not.toHaveBeenCalled();
  });
});
