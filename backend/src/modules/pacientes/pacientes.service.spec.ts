import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException, BadRequestException } from '@nestjs/common';
import { PacientesService } from './pacientes.service';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';

describe('PacientesService', () => {
  let service: PacientesService;
  let mockPrisma: any;
  let mockAuditoria: any;

  beforeEach(async () => {
    mockPrisma = {
      paciente: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      inasistenciaPorEspecialidad: { findUnique: jest.fn(), findMany: jest.fn(), update: jest.fn() },
      cita: { updateMany: jest.fn(), findMany: jest.fn() },
      antecedente: { deleteMany: jest.fn(), createMany: jest.fn() },
      $transaction: jest.fn((fn: any) => fn(mockPrisma)),
    };
    mockAuditoria = { registrar: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PacientesService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AuditoriaService, useValue: mockAuditoria },
      ],
    }).compile();

    service = module.get<PacientesService>(PacientesService);
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('lanza ConflictException si identificacion existe', async () => {
      mockPrisma.paciente.findUnique.mockResolvedValue({ id: 'exists' });

      await expect(
        service.create({ numeroIdentificacion: '1234567890', tipoIdentificacion: 'PASAPORTE', fechaNacimiento: '1990-01-01' } as any, 'user-1'),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findOne', () => {
    it('lanza NotFoundException si no existe', async () => {
      mockPrisma.paciente.findUnique.mockResolvedValue(null);

      await expect(
        service.findOne('not-found'),
      ).rejects.toThrow(NotFoundException);
    });

    it('entrega al especialista solo fecha, especialidad y estado de cada cita', async () => {
      const cita = {
        id: 'c1', fecha: new Date('2026-12-17'), horaInicio: '10:00', especialidad: 'Neurología', estado: 'CANCELADA',
        motivo: 'primera cita', motivoCancelacion: 'viaje', notaAdmin: 'interna', especialista: { nombres: 'Otro' },
      };
      mockPrisma.paciente.findUnique.mockResolvedValue({ id: 'p1', citas: [cita] });

      const paraEspecialista = await service.findOne('p1', 'ESPECIALISTA');
      expect(paraEspecialista.citas).toEqual([
        { id: 'c1', fecha: cita.fecha, horaInicio: '10:00', especialidad: 'Neurología', estado: 'CANCELADA' },
      ]);
      expect((await service.findOne('p1', 'ADMIN')).citas).toEqual([cita]);
    });
  });

  it('limita la búsqueda de Portería a la identidad y exige un criterio al listar', async () => {
    expect(await service.findAll({}, 'PORTERO')).toEqual([]);
    expect(mockPrisma.paciente.findMany).not.toHaveBeenCalled();
    mockPrisma.paciente.findMany.mockResolvedValue([]);
    await service.findAll({ q: 'Paciente', bloqueado: true }, 'PORTERO');
    await service.findByIdentificacion('Documento de prueba', 'PORTERO');
    const select = { id: true, nombres: true, apellidos: true, numeroIdentificacion: true };
    expect(mockPrisma.paciente.findMany).toHaveBeenNthCalledWith(1, expect.objectContaining({ select, take: 30 }));
    expect(mockPrisma.paciente.findMany.mock.calls[0][0].where).not.toHaveProperty('bloqueado');
    expect(mockPrisma.paciente.findMany).toHaveBeenNthCalledWith(2, expect.objectContaining({ select }));
    expect(mockPrisma.paciente.findMany.mock.calls[1][0]).not.toHaveProperty('include');
  });

  describe('bloquear', () => {
    it('setea bloqueado true y registra auditoria', async () => {
      mockPrisma.paciente.findUnique.mockResolvedValue({ id: 'pac-1', especialidadesBloqueadas: null });
      mockPrisma.paciente.update.mockResolvedValue({ id: 'pac-1', bloqueado: true, motivoBloqueo: 'Muchas inasistencias' });

      const result = await service.bloquear('pac-1', 'Muchas inasistencias', 'user-1', 'NEUROLOGIA');

      expect(mockPrisma.paciente.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'pac-1' },
          data: expect.objectContaining({
            bloqueado: true,
            motivoBloqueo: 'Muchas inasistencias',
          }),
        }),
      );
      expect(mockAuditoria.registrar).toHaveBeenCalledWith(
        expect.objectContaining({
          accion: 'BLOQUEAR_PACIENTE',
          entidad: 'Paciente',
        }),
      );
      expect(result.bloqueado).toBe(true);
    });
  });

  describe('cancelarProtocolo', () => {
    it('lanza NotFoundException si no hay registro de inasistencias', async () => {
      mockPrisma.inasistenciaPorEspecialidad.findUnique.mockResolvedValue(null);

      await expect(
        service.cancelarProtocolo('pac-1', 'NEUROLOGIA', 'Muchas faltas', 'user-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('cancela citas futuras, resetea contador y registra auditoria', async () => {
      mockPrisma.inasistenciaPorEspecialidad.findUnique.mockResolvedValue({
        id: 'inasis-1',
        contador: 3,
        notificacionEnviada: true,
      });
      mockPrisma.cita.updateMany.mockResolvedValue({ count: 2 });
      mockPrisma.inasistenciaPorEspecialidad.update.mockResolvedValue({});
      mockAuditoria.registrar.mockResolvedValue(undefined);

      const result = await service.cancelarProtocolo('pac-1', 'NEUROLOGIA', 'Muchas faltas', 'user-1');

      expect(mockPrisma.cita.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            estado: { in: ['PENDIENTE', 'CONFIRMADA', 'EN_ESPERA'] },
          }),
        }),
      );

      expect(mockPrisma.inasistenciaPorEspecialidad.update).toHaveBeenCalledWith({
        where: { id: 'inasis-1' },
        data: {
          contador: 0,
          notificacionEnviada: false,
          ultimaNotificacionSeveridad: 'PROTOCOLO_CANCELADO',
        },
      });

      expect(mockAuditoria.registrar).toHaveBeenCalledWith(
        expect.objectContaining({
          accion: 'CANCELAR_PROTOCOLO',
          entidad: 'Paciente',
        }),
        mockPrisma,
      );

      expect(result).toEqual({
        ok: true,
        especialidad: 'NEUROLOGIA',
        citasCanceladas: 2,
        message: expect.any(String),
      });
    });

    it('no cancela antes de tres faltas ni antes de guardar el aviso crítico', async () => {
      mockPrisma.inasistenciaPorEspecialidad.findUnique
        .mockResolvedValueOnce({ contador: 2, notificacionEnviada: true })
        .mockResolvedValueOnce({ contador: 3, notificacionEnviada: false });
      const cancelar = () => service.cancelarProtocolo('pac-1', 'NEUROLOGIA', 'Muchas faltas', 'user-1');
      await expect(cancelar()).rejects.toThrow(BadRequestException);
      await expect(cancelar()).rejects.toThrow(ConflictException);
      expect(mockPrisma.cita.updateMany).not.toHaveBeenCalled();
      expect(mockPrisma.inasistenciaPorEspecialidad.update).not.toHaveBeenCalled();
    });
  });
});
