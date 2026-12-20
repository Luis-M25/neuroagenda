import { ReminderScheduler } from './reminder.scheduler';

function crearScheduler() {
  const prisma = { cita: { findMany: jest.fn().mockResolvedValue([]), update: jest.fn() } };
  const config = { notifications: { reminder: { minutesBefore: 5 } } };
  const scheduler = new ReminderScheduler(prisma as never, {} as never, {} as never, config as never);
  return { prisma, scheduler };
}

describe('ReminderScheduler', () => {
  const zonaOriginal = process.env.TZ;
  afterEach(() => {
    jest.useRealTimers();
    process.env.TZ = zonaOriginal;
  });

  it.each(['America/Guayaquil', 'UTC', 'Asia/Tokyo'])('busca las citas en fecha y hora de Ecuador aunque el servidor use %s', async (zona) => {
    process.env.TZ = zona;
    // 23:57 en Ecuador del 15 de diciembre: el recordatorio de 5 minutos es para la cita de las 00:02 del 16.
    jest.useFakeTimers().setSystemTime(new Date('2026-12-16T04:57:00Z'));
    const { prisma, scheduler } = crearScheduler();

    await scheduler.enviarRecordatorios5Min();

    expect(prisma.cita.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        horaInicio: '00:02',
        fecha: { gte: new Date('2026-12-16T00:00:00Z'), lt: new Date('2026-12-17T00:00:00Z') },
      }),
    }));
  });
});
