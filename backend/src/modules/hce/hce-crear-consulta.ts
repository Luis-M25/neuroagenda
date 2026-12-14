import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../common/prisma.service';
import type { CreateConsultaDto } from './dto/hce.dto';
import { assertPuedeVerPaciente } from './hce-access.policy';

export async function abrirConsulta(prisma: PrismaService, dto: CreateConsultaDto, usuarioId: string, rol: string) {
  if (!usuarioId || !['ESPECIALISTA', 'ADMISION', 'ADMISION_PRINCIPAL', 'ADMIN'].includes(rol)) {
    throw new ForbiddenException('Sin permiso para abrir una consulta');
  }

  const guardar = async (tx: Prisma.TransactionClient) => {
    if (dto.citaId) {
      const cita = await tx.cita.findUnique({
        where: { id: dto.citaId },
        select: { pacienteId: true, especialistaId: true, especialista: { select: { usuarioId: true } } },
      });
      if (!cita) throw new NotFoundException('Cita no encontrada');
      if (rol === 'ESPECIALISTA' && cita.especialista.usuarioId !== usuarioId) {
        throw new ForbiddenException('La cita corresponde a otro especialista');
      }
      if (dto.pacienteId !== cita.pacienteId || dto.especialistaId !== cita.especialistaId) {
        throw new BadRequestException('El paciente y el especialista deben corresponder a la cita');
      }
      const existente = await tx.consultaHCE.findUnique({ where: { citaId: dto.citaId } });
      if (existente) {
        if (existente.pacienteId !== cita.pacienteId || existente.especialistaId !== cita.especialistaId) {
          throw new ConflictException('La consulta existente no corresponde a la asignación de la cita');
        }
        return existente;
      }
    } else if (rol === 'ESPECIALISTA') {
      const especialista = await tx.especialista.findUnique({ where: { usuarioId }, select: { id: true } });
      if (especialista?.id !== dto.especialistaId) throw new ForbiddenException('Especialista no autorizado');
      await assertPuedeVerPaciente(tx, dto.pacienteId, usuarioId, rol);
    }

    const { pacienteId, especialistaId } = dto;
    const { _max } = await tx.consultaHCE.aggregate({
      where: { pacienteId, especialistaId }, _max: { numeroConsulta: true },
    });
    return tx.consultaHCE.create({
      data: {
        pacienteId, especialistaId, citaId: dto.citaId || null, numeroConsulta: (_max.numeroConsulta ?? 0) + 1,
        motivoConsulta: dto.motivoConsulta, enfermedadActual: dto.enfermedadActual,
        tiempoEvolucion: dto.tiempoEvolucion, tratamientosPrevios: dto.tratamientosPrevios,
      },
    });
  };

  try {
    return await prisma.$transaction(guardar, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || !['P2034', 'P2002'].includes(error.code)) throw error;
    throw new ConflictException('La consulta cambió durante la apertura. Actualiza la cita e inténtalo de nuevo.');
  }
}
