import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { CitaEstadosService } from './cita-estados.service';
import { fechaHoyEc } from '../../../../common/utils/date-ec.utils';
import { PrismaService } from '../../../../common/prisma.service';
import { AuditoriaService } from '../../../auditoria/auditoria.service';
import { NotificationDispatcher } from '../../../notificaciones/dispatcher/notification-dispatcher.service';
import { NotificacionesService } from '../../../notificaciones/notificaciones.service';

describe('CitaEstadosService', () => {
  let service: CitaEstadosService;
  let mockPrisma: any;

  beforeEach(async () => {
    mockPrisma = {
      cita: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      consultaHCE: { findFirst: jest.fn() },
      inasistenciaPorEspecialidad: { upsert: jest.fn(), update: jest.fn() },
      usuario: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn((fn: any) => fn(mockPrisma)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CitaEstadosService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditoriaService, useValue: { registrar: jest.fn() } },
        {
          provide: NotificationDispatcher,
          useValue: { dispatchInasistencia: jest.fn(), enviarCorreoInasistencia: jest.fn() },
        },
        {
          provide: NotificacionesService,
          useValue: { crear: jest.fn(), crearParaAdmision: jest.fn(), existeReciente: jest.fn() },
        },
      ],
    }).compile();

    service = module.get<CitaEstadosService>(CitaEstadosService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('rechaza ATENDIDA si consulta no esta firmada', async () => {
    mockPrisma.cita.findUnique.mockResolvedValue({
      id: 'cita-1',
      estado: 'EN_ATENCION',
      pacienteId: 'pac-1',
      especialidad: 'NEUROLOGIA',
      paciente: { nombres: 'Juan', apellidos: 'Perez' },
      especialista: { usuarioId: 'user-1' },
      citaOriginal: null,
      citaReagendada: null,
      modificadaPor: null,
      modificaciones: [],
      citasDerivadas: [],
    });
    mockPrisma.consultaHCE.findFirst.mockResolvedValue({ motivoConsulta: 'Dolor', firmada: false });

    await expect(
      service.updateEstado('cita-1', { estado: 'ATENDIDA' }, 'user-1', 'ESPECIALISTA'),
    ).rejects.toThrow(BadRequestException);
  });

  it('acepta ATENDIDA si consulta firmada y con motivo', async () => {
    mockPrisma.cita.findUnique.mockResolvedValue({
      id: 'cita-1',
      estado: 'EN_ATENCION',
      pacienteId: 'pac-1',
      especialidad: 'NEUROLOGIA',
      paciente: { nombres: 'Juan', apellidos: 'Perez' },
      especialista: { usuarioId: 'user-1' },
      citaOriginal: null,
      citaReagendada: null,
      modificadaPor: null,
      modificaciones: [],
      citasDerivadas: [],
    });
    mockPrisma.consultaHCE.findFirst.mockResolvedValue({ motivoConsulta: 'Dolor de cabeza', firmada: true });
    mockPrisma.cita.update.mockResolvedValue({ estado: 'ATENDIDA' });

    await expect(
      service.updateEstado('cita-1', { estado: 'ATENDIDA' }, 'user-1', 'ESPECIALISTA'),
    ).resolves.not.toThrow();
  });

  it('impide que un especialista atienda la cita de otro', async () => {
    mockPrisma.cita.findUnique.mockResolvedValue({
      id: 'cita-1', estado: 'EN_ATENCION', fecha: new Date(), especialidad: 'NEUROLOGIA',
      paciente: { nombres: 'Juan', apellidos: 'Perez' },
      especialista: { usuarioId: 'otro-especialista' },
    });

    await expect(
      service.updateEstado('cita-1', { estado: 'ATENDIDA' }, 'user-1', 'ESPECIALISTA'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('permite al especialista registrar la inasistencia de su cita, no la de otro', async () => {
    mockPrisma.cita.findUnique.mockResolvedValue({
      id: 'cita-1', estado: 'CONFIRMADA', fecha: new Date('2000-01-03T00:00:00Z'), horaFin: '10:00',
      pacienteId: 'pac-1', especialidad: 'NEUROLOGIA',
      paciente: { nombres: 'Ana', apellidos: 'Prueba' }, especialista: { usuarioId: 'esp-1' },
    });
    mockPrisma.inasistenciaPorEspecialidad.upsert.mockResolvedValue({ id: 'falta', contador: 1 });
    mockPrisma.cita.update.mockResolvedValue({ estado: 'NO_ASISTIO' });

    await expect(service.updateEstado('cita-1', { estado: 'NO_ASISTIO' }, 'esp-2', 'ESPECIALISTA'))
      .rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.updateEstado('cita-1', { estado: 'NO_ASISTIO' }, 'esp-1', 'ESPECIALISTA'))
      .resolves.toMatchObject({ estado: 'NO_ASISTIO' });
    expect(mockPrisma.inasistenciaPorEspecialidad.upsert).toHaveBeenCalledTimes(1);
  });

  it('permite a Portería marcar en espera solo citas de hoy pendientes o confirmadas', async () => {
    mockPrisma.cita.findUnique.mockResolvedValue({
      id: 'cita-1', estado: 'CONFIRMADA', fecha: new Date(`${fechaHoyEc()}T05:00:00.000Z`),
      especialidad: 'NEUROLOGIA', paciente: { nombres: 'Ana', apellidos: 'Lopez' },
      especialista: { usuarioId: 'esp-1' },
    });
    mockPrisma.cita.update.mockResolvedValue({ id: 'cita-1', estado: 'EN_ESPERA' });

    await expect(
      service.updateEstado('cita-1', { estado: 'EN_ESPERA' }, 'portero-1', 'PORTERO'),
    ).resolves.toMatchObject({ estado: 'EN_ESPERA' });

    mockPrisma.cita.findUnique.mockResolvedValueOnce({
      id: 'cita-2', estado: 'CONFIRMADA', fecha: new Date('2000-01-01T05:00:00.000Z'),
      especialidad: 'NEUROLOGIA', paciente: { nombres: 'Ana', apellidos: 'Lopez' },
      especialista: { usuarioId: 'esp-1' },
    });
    await expect(
      service.updateEstado('cita-2', { estado: 'EN_ESPERA' }, 'portero-1', 'PORTERO'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('registra una falta solo al terminar el horario, incluso con una fecha antigua en UTC', async () => {
    mockPrisma.cita.findUnique.mockResolvedValue({
      id: 'cita-1', estado: 'PENDIENTE', fecha: new Date('2026-12-12T00:00:00Z'), horaFin: '20:00',
      paciente: { nombres: 'Ana', apellidos: 'Prueba' }, especialista: { usuarioId: 'esp' },
    });
    mockPrisma.inasistenciaPorEspecialidad.upsert.mockResolvedValue({ id: 'falta', contador: 1 });
    mockPrisma.cita.update.mockResolvedValue({ estado: 'NO_ASISTIO' });
    jest.useFakeTimers({ now: new Date('2026-12-13T00:59:59Z') });
    const marcar = () => service.updateEstado('cita-1', { estado: 'NO_ASISTIO' }, 'admin', 'ADMIN');
    try {
      await expect(marcar()).rejects.toBeInstanceOf(BadRequestException);
      expect(mockPrisma.cita.update).not.toHaveBeenCalled();
      expect(mockPrisma.inasistenciaPorEspecialidad.upsert).not.toHaveBeenCalled();
      jest.setSystemTime(new Date('2026-12-13T01:00:00Z'));
      await expect(marcar()).resolves.toMatchObject({ estado: 'NO_ASISTIO' });
      expect(mockPrisma.inasistenciaPorEspecialidad.upsert).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });
});
