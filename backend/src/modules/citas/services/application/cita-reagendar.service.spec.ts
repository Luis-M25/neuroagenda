import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { CitaReagendarService } from './cita-reagendar.service';
import { PrismaService } from '../../../../common/prisma.service';
import { AuditoriaService } from '../../../auditoria/auditoria.service';
import { CitaDomainService } from '../domain/cita-domain.service';
import { fechaHoyEc } from '../../../../common/utils/date-ec.utils';

describe('CitaReagendarService', () => {
  let service: CitaReagendarService;
  let mockPrisma: any;
  let mockAuditoria: any;
  let mockDomain: any;
  const fechaFutura = fechaHoyEc(new Date(Date.now() + 2 * 86400000));

  const baseCita = {
    id: 'cita-1',
    estado: 'PENDIENTE',
    especialistaId: 'esp-1',
    pacienteId: 'pac-1',
    fecha: new Date('2025-01-01'),
    horaInicio: '10:00',
    horaFin: '11:00',
    duracionMinutos: 60,
    especialidad: 'NEUROLOGIA',
    lugar: 'Consultorio 1',
    motivo: 'Control',
    notaAdmin: null,
    paciente: { nombres: 'Juan', apellidos: 'Perez' },
    especialista: { nombres: 'Dr.', apellidos: 'Smith', usuario: {} },
    citaOriginal: null,
    citaReagendada: null,
    modificadaPor: null,
    modificaciones: [],
    citasDerivadas: [],
  };

  beforeEach(async () => {
    mockPrisma = {
      cita: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      consultaHCE: { findUnique: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((fn: any) => fn(mockPrisma)),
    };
    mockAuditoria = { registrar: jest.fn() };
    mockDomain = {
      conflicts: {
        validarConflictos: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CitaReagendarService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditoriaService, useValue: mockAuditoria },
        { provide: CitaDomainService, useValue: mockDomain },
      ],
    }).compile();

    service = module.get<CitaReagendarService>(CitaReagendarService);
  });

  it('marca cita original como REAGENDADA', async () => {
    mockPrisma.cita.findUnique.mockResolvedValue(baseCita);
    mockPrisma.cita.create.mockResolvedValue({ ...baseCita, id: 'cita-2', estado: 'PENDIENTE' });
    mockPrisma.cita.update.mockResolvedValue({ ...baseCita, estado: 'REAGENDADA' });

    const result = await service.reagendar('cita-1', {
      fecha: fechaFutura,
      horaInicio: '10:00',
      horaFin: '11:00',
    } as any, 'user-1');

    expect(mockPrisma.cita.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'cita-1' },
        data: expect.objectContaining({ estado: 'REAGENDADA' }),
      }),
    );
    expect(result.citaOriginal.estado).toBe('REAGENDADA');
  });

  it('rechaza estado ATENDIDA', async () => {
    mockPrisma.cita.findUnique.mockResolvedValue({ ...baseCita, estado: 'ATENDIDA' });

    await expect(
      service.reagendar('cita-1', {
        fecha: fechaFutura,
        horaInicio: '10:00',
        horaFin: '11:00',
      } as any, 'user-1'),
    ).rejects.toThrow('No se puede reagendar esta cita');
  });

  it('rechaza una fecha pasada según el día de Ecuador sin escribir la cita', async () => {
    const ayer = fechaHoyEc(new Date(Date.now() - 86400000));
    await expect(service.reagendar('cita-1', { fecha: ayer, horaInicio: '10:00', horaFin: '11:00' }, 'user-1'))
      .rejects.toThrow(BadRequestException);
    expect(mockPrisma.cita.create).not.toHaveBeenCalled();
  });

  it('rechaza una nueva cita de media hora antes de escribir', async () => {
    await expect(service.reagendar('cita-1', {
      fecha: fechaFutura, horaInicio: '10:00', horaFin: '10:30',
    }, 'user-1')).rejects.toThrow('La cita debe durar 60 minutos');
    expect(mockPrisma.cita.create).not.toHaveBeenCalled();
  });

  it('crea nueva cita PENDIENTE linkeada', async () => {
    mockPrisma.cita.findUnique.mockResolvedValue(baseCita);
    const newCita = { ...baseCita, id: 'cita-2', estado: 'PENDIENTE', citaOrigenId: 'cita-1' };
    mockPrisma.cita.create.mockResolvedValue(newCita);
    mockPrisma.cita.update.mockResolvedValue({ ...baseCita, estado: 'REAGENDADA' });

    const result = await service.reagendar('cita-1', {
      fecha: fechaFutura,
      horaInicio: '10:00',
      horaFin: '11:00',
    } as any, 'user-1');

    expect(mockPrisma.cita.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          estado: 'PENDIENTE',
          citaOrigenId: 'cita-1',
        }),
      }),
    );
    expect(result.nuevaCita.estado).toBe('PENDIENTE');
    expect(result.nuevaCita.id).toBe('cita-2');
  });
});
