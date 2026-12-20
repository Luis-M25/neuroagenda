import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { fechaHoyEc, rangoDiasAgenda } from '../../common/utils/date-ec.utils';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { ESTADOS_PROTOCOLO_PENDIENTE, LIMITE_INASISTENCIAS } from '../citas/services/domain/inasistencias';
import { transaccionAgenda } from '../citas/services/domain/cita-transaction';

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
  const citasActualizadas = await transaccionAgenda(prisma, async (tx) => {
    const inasistencia = await tx.inasistenciaPorEspecialidad.findUnique({
      where: { pacienteId_especialidad: { pacienteId, especialidad } },
    });
    if (!inasistencia) throw new NotFoundException('No se encontró un registro de inasistencias en esa especialidad');
    if (inasistencia.contador < LIMITE_INASISTENCIAS) {
      throw new BadRequestException(`El protocolo requiere al menos ${LIMITE_INASISTENCIAS} inasistencias para cancelarse por este motivo`);
    }
    if (!inasistencia.notificacionEnviada) {
      throw new ConflictException('La decisión está pendiente del aviso a los responsables del protocolo');
    }
    const actualizadas = await tx.cita.updateMany({
      where: {
        pacienteId,
        especialidad,
        estado: { in: ESTADOS_PROTOCOLO_PENDIENTE },
        fecha: { gte: rangoDiasAgenda(fechaHoyEc()).gte },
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
      data: { contador: 0, notificacionEnviada: false, ultimaNotificacionSeveridad: 'PROTOCOLO_CANCELADO' },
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
