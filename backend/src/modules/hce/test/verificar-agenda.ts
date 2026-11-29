import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma.service';
import { parseEcDate } from '../../../common/utils/date-ec.utils';
import { CitaConflictsService } from '../../citas/services/domain/cita-conflicts.service';
import { CitaRecurrenceService } from '../../citas/services/domain/cita-recurrence.service';
import { CitaReagendarService } from '../../citas/services/application/cita-reagendar.service';
import { transaccionAgenda } from '../../citas/services/domain/cita-transaction';

export async function verificarAgenda(prisma: PrismaService, pacienteId: string, esp: { id: string; usuarioId: string }, especialidad: string) {
  const conflicts = new CitaConflictsService(prisma);
  const recurrence = new CitaRecurrenceService(conflicts);
  const reagendar = new CitaReagendarService(prisma, { registrar: jest.fn() } as any, { conflicts } as any);
  const datos = { pacienteId, especialistaId: esp.id, especialidad, lugar: 'Prueba', motivo: 'Control', horaInicio: '10:00', horaFin: '11:00', duracionMinutos: 60 };
  const ocupada = await prisma.cita.create({ data: { ...datos, fecha: parseEcDate('2030-05-03') } });

  await expect(transaccionAgenda(prisma, async (tx) => {
    const origen = await tx.cita.create({ data: { ...datos, fecha: parseEcDate('2030-05-01') } });
    await recurrence.generarCitasRecurrentes(origen, {
      recurrenciaDetalle: [
        { fecha: '2030-05-02', horaInicio: '10:00', horaFin: '11:00' },
        { fecha: '2030-05-03', horaInicio: '10:30', horaFin: '11:30' },
      ],
    } as any, [], tx);
  })).rejects.toThrow(ConflictException);
  expect(await prisma.cita.count({ where: { pacienteId, fecha: { gte: parseEcDate('2030-05-01'), lt: parseEcDate('2030-05-03') } } })).toBe(0);

  const intentos = await Promise.allSettled(['2030-05-04', '2030-05-05'].map(fecha =>
    reagendar.reagendar(ocupada.id, { fecha, horaInicio: '10:00', horaFin: '10:30' }, esp.usuarioId),
  ));
  expect(intentos.filter(r => r.status === 'fulfilled')).toHaveLength(1);
  expect(await prisma.cita.findMany({ where: { citaOrigenId: ocupada.id }, select: { duracionMinutos: true } })).toEqual([{ duracionMinutos: 30 }]);
}
