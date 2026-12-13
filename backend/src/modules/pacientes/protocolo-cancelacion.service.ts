import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { fechaHoyEc, parseEcDate } from '../../common/utils/date-ec.utils';
import { AuditoriaService } from '../auditoria/auditoria.service';

/**
 * Cancela en una sola transacción las citas futuras de una especialidad y
 * reinicia el contador de inasistencias del paciente.
 */
export async function cancelarProtocoloPorInasistencias(
  prisma: PrismaService,
  auditoriaService: AuditoriaService,
  pacienteId: string,
  especialidad: string,
  motivo: string,
  userId: string,
) {
  const inasistencia = await prisma.inasistenciaPorEspecialidad.findUnique({
    where: { pacienteId_especialidad: { pacienteId, especialidad } },
  });
  if (!inasistencia) {
    throw new NotFoundException(`No se encontró un registro de inasistencias para el paciente ${pacienteId} en la especialidad ${especialidad}`);
  }

  const citasActualizadas = await prisma.$transaction(async (tx) => {
    const actualizadas = await tx.cita.updateMany({
      where: {
        pacienteId,
        especialidad,
        estado: { in: ['PENDIENTE', 'CONFIRMADA', 'EN_ESPERA'] },
        fecha: { gte: parseEcDate(fechaHoyEc()) },
      },
      data: {
        estado: 'CANCELADA',
        canceladaPor: 'ADMIN',
        motivoCancelacion: motivo,
        fechaCancelacion: new Date(),
        slotLiberado: true,
      },
    });

    await tx.inasistenciaPorEspecialidad.update({
      where: { id: inasistencia.id },
      data: { contador: 0, ultimaNotificacionSeveridad: 'PROTOCOLO_CANCELADO' },
    });

    await auditoriaService.registrar({
      usuarioId: userId,
      accion: 'CANCELAR_PROTOCOLO',
      entidad: 'Paciente',
      entidadId: pacienteId,
      motivo,
      detalle: { especialidad, inasistencias: inasistencia.contador, citasCanceladas: actualizadas.count },
    }, tx);

    return actualizadas;
  });

  return {
    ok: true,
    especialidad,
    citasCanceladas: citasActualizadas.count,
    message: `Protocolo cancelado: se cancelaron ${citasActualizadas.count} citas futuras del paciente en la especialidad ${especialidad}.`,
  };
}
