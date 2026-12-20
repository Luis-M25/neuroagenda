import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../../common/prisma.service';
import type { AuditoriaService } from '../auditoria/auditoria.service';
import { CalendarioService } from './calendario.service';

describe('Visibilidad de eventos del calendario', () => {
  const inicio = '2026-12-01';
  const fin = '2026-12-07';
  const especialista = { findUnique: jest.fn() };
  const cita = { findMany: jest.fn() };
  const calendario = new CalendarioService({ especialista, cita } as unknown as PrismaService, {} as AuditoriaService);

  beforeEach(() => {
    jest.resetAllMocks();
    especialista.findUnique.mockResolvedValue({ id: 'propio' });
    cita.findMany.mockResolvedValue([]);
  });

  it('limita al especialista autenticado a su calendario cuando no aplica filtros', async () => {
    await calendario.getEventos(inicio, fin, undefined, 'usuario', 'ESPECIALISTA');
    expect(cita.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ especialistaId: 'propio' }),
    }));
  });

  it('muestra las citas canceladas, salvo las que ya liberaron su horario', async () => {
    await calendario.getEventos(inicio, fin, 'propio', 'admision', 'ADMISION');
    expect(cita.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ NOT: { estado: 'CANCELADA', slotLiberado: true } }),
    }));
    expect(cita.findMany.mock.calls[0][0].where).not.toHaveProperty('estado');
  });

  it('rechaza filtros ajenos y sesiones sin perfil asociado antes de consultar citas', async () => {
    await expect(calendario.getEventos(inicio, fin, 'otro', 'usuario', 'ESPECIALISTA')).rejects.toBeInstanceOf(ForbiddenException);
    especialista.findUnique.mockResolvedValueOnce(null);
    await expect(calendario.getEventos(inicio, fin, undefined, 'usuario', 'ESPECIALISTA')).rejects.toBeInstanceOf(ForbiddenException);
    expect(cita.findMany).not.toHaveBeenCalled();
  });

  it('mantiene el filtro por profesional para Admisión', async () => {
    cita.findMany.mockResolvedValue([{
      id: 'cita-prueba', fecha: new Date(`${inicio}T05:00:00.000Z`), horaInicio: '09:00', horaFin: '09:30', estado: 'CONFIRMADA',
      especialista: { id: 'propio', nombres: 'Profesional', apellidos: 'Prueba' },
      paciente: { nombres: 'Paciente', apellidos: 'Prueba', telefono: '0000000000' },
    }]);
    const [admision] = await calendario.getEventos(inicio, fin, 'propio', 'admision', 'ADMISION');
    expect(cita.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ especialistaId: 'propio' }),
    }));
    expect(admision).toMatchObject({ start: `${inicio}T09:00:00`, extendedProps: { pacienteTelefono: '0000000000' } });
  });

  it('limita Portería al día de Ecuador y omite motivo y teléfono', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-05T01:00:00Z') });
    try {
      expect(await calendario.getEventos('2026-12-05', fin, undefined, 'portero', 'PORTERO')).toEqual([]);
      expect(cita.findMany).not.toHaveBeenCalled();
      cita.findMany.mockResolvedValue([{
        id: 'cita-prueba', fecha: new Date('2026-12-04T00:00:00Z'), horaInicio: '09:00', horaFin: '10:00', estado: 'CONFIRMADA',
        especialista: { id: 'propio', nombres: 'Profesional', apellidos: 'Prueba' },
        paciente: { nombres: 'Paciente', apellidos: 'Prueba', telefono: '0000000000' }, motivo: 'Clínico',
      }]);
      const [evento] = await calendario.getEventos(inicio, fin, undefined, 'portero', 'PORTERO');
      expect(cita.findMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({ fecha: { gte: new Date('2026-12-04T00:00:00Z'), lt: new Date('2026-12-05T00:00:00Z') } }),
      }));
      expect(evento.extendedProps).not.toHaveProperty('pacienteTelefono');
      expect(evento.extendedProps).not.toHaveProperty('motivo');
    } finally {
      jest.useRealTimers();
    }
  });
});

describe('Bloqueo de días del calendario', () => {
  const diaBloqueado = { findFirst: jest.fn(), upsert: jest.fn() };
  const cita = { findMany: jest.fn(), updateMany: jest.fn() };
  const prisma: {
    diaBloqueado: typeof diaBloqueado;
    cita: { findMany: jest.Mock; updateMany: jest.Mock };
    $transaction: jest.Mock;
  } = {
    diaBloqueado,
    cita,
    $transaction: jest.fn(),
  };
  const auditoria = { registrar: jest.fn() };
  const service = new CalendarioService(prisma as unknown as PrismaService, auditoria as unknown as AuditoriaService);

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((fn: any) => fn(prisma));
    diaBloqueado.findFirst.mockResolvedValue(null);
    cita.findMany.mockResolvedValue([]);
    diaBloqueado.upsert.mockImplementation(({ create }: any) => ({ id: 'bloqueo-1', ...create }));
  });

  it('guarda el día seleccionado al inicio del día de Ecuador', async () => {
    await service.bloquearDia({ fecha: '2099-12-10', motivo: 'Mantenimiento' }, 'usuario');

    expect(diaBloqueado.upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { fecha: new Date('2099-12-10T05:00:00.000Z') },
      create: { fecha: new Date('2099-12-10T05:00:00.000Z'), motivo: 'Mantenimiento' },
    }));
  });

  it('rechaza fechas pasadas e inválidas sin escribir el bloqueo', async () => {
    await expect(service.bloquearDia({ fecha: '2000-01-01', motivo: 'Pasado' }, 'usuario'))
      .rejects.toBeInstanceOf(BadRequestException);
    await expect(service.bloquearDia({ fecha: '2099-02-31', motivo: 'Inválida' }, 'usuario'))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(diaBloqueado.upsert).not.toHaveBeenCalled();
  });

  it('incluye las citas antiguas UTC y no bloquea el día mientras queden citas por reagendar', async () => {
    cita.findMany.mockResolvedValue([{
      id: 'cita-antigua', paciente: { nombres: 'Paciente', apellidos: 'Prueba' },
      especialista: { nombres: 'Profesional', apellidos: 'Prueba' }, horaInicio: '10:00', horaFin: '10:30', estado: 'PENDIENTE',
    }]);
    await expect(service.bloquearDia({ fecha: '2099-12-10', motivo: 'Mantenimiento', reagendarCitas: true }, 'usuario'))
      .resolves.toMatchObject({
        requiereAccion: true,
        citasAfectadas: [{
          id: 'cita-antigua', fecha: '2099-12-10',
          paciente: { nombres: 'Paciente', apellidos: 'Prueba' },
          especialista: { nombres: 'Profesional', apellidos: 'Prueba' },
        }],
      });
    expect(cita.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        fecha: { gte: new Date('2099-12-10T00:00:00Z'), lt: new Date('2099-12-11T00:00:00Z') },
        estado: { notIn: ['CANCELADA', 'ATENDIDA', 'NO_ASISTIO', 'REAGENDADA'] },
      }),
    }));
    expect(diaBloqueado.upsert).not.toHaveBeenCalled();
  });

  it('cancela las citas con el motivo del bloqueo y libera su horario cuando se confirma', async () => {
    cita.findMany.mockResolvedValue([{
      id: 'cita-1', paciente: { nombres: 'Paciente', apellidos: 'Prueba' },
      especialista: { nombres: 'Profesional', apellidos: 'Prueba' }, horaInicio: '10:00', horaFin: '10:30', estado: 'EN_ESPERA',
    }]);
    await service.bloquearDia({ fecha: '2099-12-10', motivo: 'Capacitación', cancelarCitas: true }, 'usuario');

    expect(cita.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ['cita-1'] } },
      data: expect.objectContaining({
        estado: 'CANCELADA',
        motivoCancelacion: 'Día bloqueado: Capacitación',
        slotLiberado: true,
      }),
    });
    expect(diaBloqueado.upsert).toHaveBeenCalled();
  });
});
