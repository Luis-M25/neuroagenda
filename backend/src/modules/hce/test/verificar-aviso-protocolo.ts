import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../../../common/prisma.service';
import { parseEcDate } from '../../../common/utils/date-ec.utils';
import type { AuditoriaService } from '../../auditoria/auditoria.service';
import { CitaEstadosService } from '../../citas/services/application/cita-estados.service';
import { NotificationDispatcher } from '../../notificaciones/dispatcher/notification-dispatcher.service';
import { NotificacionesService, TIPO_NOTIFICACION } from '../../notificaciones/notificaciones.service';
import type { NotificacionesGateway } from '../../notificaciones/websocket/notificaciones.gateway';
import { cancelarProtocoloPorInasistencias } from '../../pacientes/protocolo-cancelacion.service';

export async function verificarAvisoProtocolo(
  prisma: PrismaService, pacienteId: string, especialidad: string, adminId: string,
  especialista: { id: string; usuarioId: string }, especialistaFuturo: { id: string; usuarioId: string },
) {
  const auditoria = { registrar: jest.fn() } as unknown as AuditoriaService;
  const dispatcher = new NotificationDispatcher();
  const gateway = { emitToUser: jest.fn() } as unknown as NotificacionesGateway;
  const notificaciones = new NotificacionesService(prisma, gateway, dispatcher);
  const citas = new CitaEstadosService(prisma, auditoria, dispatcher, notificaciones);
  const base = { pacienteId, especialidad, horaInicio: '08:00', horaFin: '09:00', lugar: 'Prueba', duracionMinutos: 60, motivo: 'Prueba' };
  const faltas = await prisma.cita.createManyAndReturn({
    data: ['2025-03-12', '2025-03-13', '2025-03-14'].map((fecha) => ({
      ...base, fecha: parseEcDate(fecha), especialistaId: especialista.id,
    })),
  });
  const futura = await prisma.cita.create({
    data: { ...base, fecha: parseEcDate('2099-10-11'), especialistaId: especialistaFuturo.id },
  });
  const cancelar = () => cancelarProtocoloPorInasistencias(prisma, auditoria, pacienteId, especialidad, 'Decisión de prueba', adminId);
  const marcarFalta = ({ id }: { id: string }) => citas.updateEstado(id, { estado: 'NO_ASISTIO' }, adminId, 'ADMIN');
  const avisos = () => prisma.notificacion.findMany({
    where: { refId: pacienteId, tipo: TIPO_NOTIFICACION.PROTOCOLO_CRITICO }, select: { usuarioId: true },
  });
  const contador = () => prisma.inasistenciaPorEspecialidad.findUniqueOrThrow({
    where: { pacienteId_especialidad: { pacienteId, especialidad } },
  });

  await marcarFalta(faltas[0]);
  await marcarFalta(faltas[1]);
  expect(await avisos()).toHaveLength(0);
  await expect(cancelar()).rejects.toBeInstanceOf(BadRequestException);
  expect(await prisma.cita.findUnique({ where: { id: futura.id } })).toMatchObject({ estado: 'PENDIENTE' });

  await marcarFalta(faltas[2]);
  const ciclo = await contador();
  expect(ciclo).toMatchObject({ contador: 3, notificacionEnviada: true, ultimaNotificacionSeveridad: 'CRITICA' });
  expect((await avisos()).map(({ usuarioId }) => usuarioId).sort()).toEqual(
    [adminId, especialista.usuarioId, especialistaFuturo.usuarioId].sort(),
  );
  await expect(notificaciones.avisarProtocoloCritico(ciclo.id)).resolves.toBe(false);
  await expect(cancelar()).resolves.toMatchObject({ ok: true });
  expect(await prisma.cita.findUnique({ where: { id: futura.id } })).toMatchObject({ estado: 'CANCELADA', slotLiberado: true });
  expect(await contador()).toMatchObject({ contador: 0, notificacionEnviada: false });
}
