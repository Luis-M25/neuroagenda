import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { EnfermeroService } from './enfermero.service';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { NotificacionesService } from '../notificaciones/notificaciones.service';

describe('EnfermeroService.guardarSignosVitales', () => {
  let service: EnfermeroService;
  let prisma: any;
  let auditoria: { registrar: jest.Mock };

  const cita = {
    id: 'cita-1',
    pacienteId: 'pac-1',
    especialistaId: 'esp-1',
    consultaHCE: { id: 'consulta-1' },
  };

  beforeEach(async () => {
    prisma = {
      cita: { findUnique: jest.fn().mockResolvedValue(cita) },
      signoVital: { create: jest.fn().mockResolvedValue({ id: 'signo-1' }) },
      consultaHCE: { create: jest.fn(), update: jest.fn() },
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation((fn: any) => fn({
      ...prisma,
      $queryRaw: jest.fn().mockResolvedValue([{ firmada: false }]),
    }));
    auditoria = { registrar: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EnfermeroService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditoriaService, useValue: auditoria },
        { provide: NotificacionesService, useValue: { crear: jest.fn() } },
      ],
    }).compile();

    service = module.get<EnfermeroService>(EnfermeroService);
  });

  it('rechaza modificar signos vitales de una consulta firmada', async () => {
    prisma.$transaction.mockImplementation((fn: any) => fn({
      ...prisma,
      $queryRaw: jest.fn().mockResolvedValue([{ firmada: true }]),
    }));

    await expect(
      service.guardarSignosVitales('cita-1', { presionArterial: '120/80' }, 'user-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.signoVital.create).not.toHaveBeenCalled();
  });

  it('registra los signos y actualiza la consulta dentro de la transacción', async () => {
    const signo = await service.guardarSignosVitales(
      'cita-1',
      { peso: 70, talla: 175, presionArterial: '120/80' },
      'user-1',
    );

    expect(signo).toEqual({ id: 'signo-1' });
    expect(prisma.signoVital.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ consultaId: 'consulta-1', imc: 22.9 }),
    }));
    expect(prisma.consultaHCE.update).toHaveBeenCalledWith({
      where: { id: 'consulta-1' },
      data: { updatedAt: expect.any(Date) },
    });
    expect(auditoria.registrar).toHaveBeenCalledWith(
      expect.objectContaining({ accion: 'REGISTRAR_SIGNOS_VITALES' }),
      expect.anything(),
    );
  });
});
