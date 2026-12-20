import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../../common/prisma.service';
import type { AuditoriaService } from '../auditoria/auditoria.service';
import { BloqueosGrupalesService } from './bloqueos-grupales.service';

describe('Bloqueo grupal de especialistas con citas pendientes', () => {
  const cita = { findMany: jest.fn(), updateMany: jest.fn() };
  const bloqueoGrupal = { create: jest.fn() };
  const prisma = {
    cita,
    bloqueoGrupal,
    $transaction: jest.fn(),
  };
  const auditoria = { registrar: jest.fn() };
  const service = new BloqueosGrupalesService(prisma as unknown as PrismaService, auditoria as unknown as AuditoriaService);
  const dto = {
    nombre: 'Bloqueo 2099-12-10',
    descripcion: 'Capacitación',
    fechaInicio: '2099-12-10',
    fechaFin: '2099-12-10',
    especialistaIds: ['esp-1'],
  };
  const citaPendiente = {
    id: 'cita-1',
    fecha: new Date('2099-12-10T05:00:00.000Z'),
    horaInicio: '10:00',
    horaFin: '10:30',
    estado: 'EN_ESPERA',
    paciente: { nombres: 'Paciente', apellidos: 'Prueba' },
    especialista: { nombres: 'Profesional', apellidos: 'Prueba' },
  };

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((fn: (tx: typeof prisma) => unknown) => fn(prisma));
    cita.findMany.mockResolvedValue([citaPendiente]);
    cita.updateMany.mockResolvedValue({ count: 1 });
    bloqueoGrupal.create.mockResolvedValue({ id: 'bloqueo-1' });
  });

  it('pide confirmación devolviendo las citas activas, incluidas las que ya están en espera', async () => {
    let error: unknown;
    try {
      await service.create(dto, 'usuario');
    } catch (e) {
      error = e;
    }

    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getResponse()).toMatchObject({ codigo: 'CITAS_PENDIENTES', citas: [citaPendiente] });
    expect(cita.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        especialistaId: { in: ['esp-1'] },
        estado: { notIn: ['CANCELADA', 'ATENDIDA', 'NO_ASISTIO', 'REAGENDADA'] },
      }),
    }));
    expect(bloqueoGrupal.create).not.toHaveBeenCalled();
  });

  it('exige el motivo cuando se confirman las citas para cancelar', async () => {
    await expect(service.create({ ...dto, descripcion: '  ', cancelarCitas: true }, 'usuario'))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(cita.updateMany).not.toHaveBeenCalled();
    expect(bloqueoGrupal.create).not.toHaveBeenCalled();
  });

  it('cancela las citas con el motivo indicado y crea el bloqueo en la misma transacción', async () => {
    await service.create({ ...dto, cancelarCitas: true }, 'usuario');

    expect(cita.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['cita-1'] } },
      data: expect.objectContaining({
        estado: 'CANCELADA',
        motivoCancelacion: 'Bloqueo de especialistas: Capacitación',
        slotLiberado: true,
      }),
    });
    expect(bloqueoGrupal.create).toHaveBeenCalled();
    expect(auditoria.registrar).toHaveBeenCalledWith(expect.objectContaining({
      detalle: expect.objectContaining({ citasCanceladas: 1 }),
    }), prisma);
  });

  it('sin fecha de fin revisa todas las citas futuras, no solo la del primer día', async () => {
    await expect(service.create({ ...dto, fechaFin: undefined }, 'usuario')).rejects.toBeInstanceOf(BadRequestException);

    const { fecha } = cita.findMany.mock.calls[0][0].where;
    expect(fecha).toEqual({ gte: new Date('2099-12-10T00:00:00.000Z') });
  });

  it('no cuenta los días pasados como citas por atender', async () => {
    await expect(service.create({ ...dto, fechaInicio: '2000-01-01' }, 'usuario')).rejects.toBeInstanceOf(BadRequestException);

    expect(cita.findMany.mock.calls[0][0].where.fecha.gte.getTime()).toBeGreaterThan(new Date('2020-01-01').getTime());
  });
});
