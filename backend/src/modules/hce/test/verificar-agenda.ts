import { BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma.service';
import { parseEcDate } from '../../../common/utils/date-ec.utils';
import { CitaConflictsService } from '../../citas/services/domain/cita-conflicts.service';
import { CitaRecurrenceService } from '../../citas/services/domain/cita-recurrence.service';
import { CitaReagendarService } from '../../citas/services/application/cita-reagendar.service';
import { transaccionAgenda } from '../../citas/services/domain/cita-transaction';
import { HorariosService } from '../../horarios/horarios.service';
import { CitaCreateService } from '../../citas/services/application/cita-create.service';
import { CitaDomainService } from '../../citas/services/domain/cita-domain.service';
import { CitaSlotsService } from '../../citas/services/domain/cita-slots.service';
import type { AuditoriaService } from '../../auditoria/auditoria.service';
import { verificarEnviosProtocolo } from './verificar-envios-protocolo';

export async function verificarAgenda(prisma: PrismaService, pacienteId: string, esp: { id: string; usuarioId: string }, especialidad: string) {
  const conflicts = new CitaConflictsService(prisma);
  const recurrence = new CitaRecurrenceService(conflicts);
  const reagendar = new CitaReagendarService(prisma, { registrar: jest.fn() } as any, { conflicts } as any);
  const datos = { pacienteId, especialistaId: esp.id, especialidad, lugar: 'Prueba', motivo: 'Control', horaInicio: '10:00', horaFin: '11:00', duracionMinutos: 60 };
  const ocupada = await prisma.cita.create({ data: { ...datos, horaFin: '10:30', duracionMinutos: 30, fecha: parseEcDate('2030-05-03') } });
  const horarios = new HorariosService(prisma, { registrar: jest.fn() } as any);
  const horario = await prisma.horarioEspecialista.create({
    data: { especialistaId: esp.id, diaSemana: 5, horaInicio: '10:00', horaFin: '12:30', duracionMinutos: 30 },
  });
  try {
    expect(await horarios.getAvailableSlots(esp.id, '2030-05-03')).toEqual([
      { horaInicio: '10:00', horaFin: '11:00', duracionMinutos: 60, estado: 'OCUPADO_ESPECIALISTA' },
      { horaInicio: '11:00', horaFin: '12:00', duracionMinutos: 60, estado: 'DISPONIBLE' },
    ]);
    await prisma.especialista.update({ where: { id: esp.id }, data: { tienePasantes: true } });
    const pasante = await prisma.pasante.create({
      data: { especialistaId: esp.id, nombres: 'Pasante', apellidos: 'Prueba', tipoIdentificacion: 'PASAPORTE', numeroIdentificacion: 'AGENDA-TEST' },
    });
    const citaPasante = await prisma.cita.create({
      data: { ...datos, atendidaPorId: pasante.id, fecha: ocupada.fecha, horaInicio: '11:00', horaFin: '12:00' },
    });
    try {
      const estados = async (paciente?: string) =>
        (await horarios.getAvailableSlots(esp.id, '2030-05-03', paciente, pasante.id)).map(({ estado }) => estado);
      expect(await estados()).toEqual(['DISPONIBLE', 'OCUPADO_PASANTE']);
      expect(await estados(pacienteId)).toEqual(['OCUPADO_PACIENTE', 'OCUPADO_PASANTE']);
      await prisma.pasante.update({ where: { id: pasante.id }, data: { activo: false } });
      await expect(estados()).rejects.toBeInstanceOf(BadRequestException);
    } finally {
      await prisma.cita.delete({ where: { id: citaPasante.id } });
      await prisma.pasante.delete({ where: { id: pasante.id } });
      await prisma.especialista.update({ where: { id: esp.id }, data: { tienePasantes: false } });
    }
  } finally {
    await prisma.horarioEspecialista.delete({ where: { id: horario.id } });
  }

  const turnos = await prisma.horarioEspecialista.createManyAndReturn({
    data: [4, 5, 6, 0].map(diaSemana => ({
      especialistaId: esp.id, diaSemana, horaInicio: '10:00', horaFin: '12:00', duracionMinutos: 60,
    })),
    select: { id: true },
  });
  try {
    await expect(transaccionAgenda(prisma, async (tx) => {
      const origen = await tx.cita.create({ data: { ...datos, fecha: parseEcDate('2030-05-01') } });
      await recurrence.generarCitasRecurrentes(origen, {
        recurrenciaDetalle: [
          { fecha: '2030-05-02', horaInicio: '10:00', horaFin: '11:00' },
          { fecha: '2030-05-03', horaInicio: '10:00', horaFin: '11:00' },
        ],
      } as any, [], tx);
    })).rejects.toThrow(ConflictException);
    expect(await prisma.cita.count({ where: { pacienteId, fecha: { gte: parseEcDate('2030-05-01'), lt: parseEcDate('2030-05-03') } } })).toBe(0);

    await expect(reagendar.reagendar(ocupada.id, { fecha: '2030-05-04', horaInicio: '08:00', horaFin: '09:00' }, esp.usuarioId))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(await prisma.cita.count({ where: { citaOrigenId: ocupada.id } })).toBe(0);
    const intentos = await Promise.allSettled(['2030-05-04', '2030-05-05'].map(fecha =>
      reagendar.reagendar(ocupada.id, { fecha, horaInicio: '10:00', horaFin: '11:00' }, esp.usuarioId),
    ));
    expect(intentos.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect(await prisma.cita.findMany({ where: { citaOrigenId: ocupada.id }, select: { duracionMinutos: true } })).toEqual([{ duracionMinutos: 60 }]);
    expect(await prisma.cita.findUnique({ where: { id: ocupada.id }, select: { duracionMinutos: true } })).toEqual({ duracionMinutos: 30 });
  } finally {
    await prisma.horarioEspecialista.deleteMany({ where: { id: { in: turnos.map(({ id }) => id) } } });
  }
}

export async function verificarProtocoloAtomico(prisma: PrismaService, pacienteId: string, esp: { id: string; usuarioId: string }, especialidad: string) {
  const conflictos = new CitaConflictsService(prisma);
  const auditoria = { registrar: jest.fn() };
  const servicio = new CitaCreateService(
    prisma, auditoria as unknown as AuditoriaService,
    new CitaDomainService(conflictos, new CitaSlotsService(prisma), new CitaRecurrenceService(conflictos)),
  );
  const fechas = ['2099-11-10', '2099-11-11', '2099-11-12'];
  const base = {
    pacienteId, especialistaId: esp.id, especialidad, lugar: 'Consultorio de prueba', motivo: 'Prueba',
    horaInicio: '10:00', horaFin: '11:00', duracionMinutos: 60,
  };
  const horarios = await prisma.horarioEspecialista.createManyAndReturn({
    data: fechas.map((fecha) => ({
      especialistaId: esp.id, diaSemana: parseEcDate(fecha).getUTCDay(), horaInicio: '10:00', horaFin: '12:00', duracionMinutos: 60,
    })),
    select: { id: true },
  });
  try {
    await prisma.cita.create({ data: { ...base, fecha: parseEcDate(fechas[1]) } });
    const solicitud = fechas.map((fecha) => ({
      ...base, fecha, tipo: 'EVALUACION', notificarWhatsapp: true, correoConfirmacion: 'paciente@example.test',
    }));
    await expect(servicio.crearProtocolo(solicitud, esp.usuarioId)).rejects.toThrow(ConflictException);
    expect(await prisma.cita.count({ where: { pacienteId, protocoloId: { not: null } } })).toBe(0);
    expect(auditoria.registrar).not.toHaveBeenCalled();
    expect(await prisma.confirmacionCita.count({ where: { cita: { pacienteId } } })).toBe(0);

    const creadas = await servicio.crearProtocolo([solicitud[0], solicitud[2]], esp.usuarioId);
    expect(creadas).toHaveLength(2);
    expect(creadas[0].protocoloId).toBeTruthy();
    expect(creadas[1].protocoloId).toBe(creadas[0].protocoloId);
    await verificarEnviosProtocolo(prisma, creadas.map(({ id }) => id));
  } finally {
    await prisma.horarioEspecialista.deleteMany({ where: { id: { in: horarios.map(({ id }) => id) } } });
  }
}
