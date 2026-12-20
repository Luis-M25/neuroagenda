import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma, Cita } from '../../../../generated/prisma/client';
import { normalizeTime } from '../../../../common/utils/time.utils';
import { validarIntervaloCita } from '../../../../common/utils/duracion-cita';
import { parseEcDate } from '../../../../common/utils/date-ec.utils';
import { CreateCitaDto } from '../../dto/create-cita.dto';
import { CitaConflictsService } from './cita-conflicts.service';

const MAX_SERIE = 52;
const DIA_MS = 86_400_000;

@Injectable()
export class CitaRecurrenceService {
  constructor(private conflicts: CitaConflictsService) {}

  async generarCitasRecurrentes(origen: Cita, dto: CreateCitaDto, dias: number[], tx: Prisma.TransactionClient) {
    const fin = dto.recurrenciaFechaFin ? parseEcDate(dto.recurrenciaFechaFin).getTime() : Infinity;
    const limite = (dto.recurrenciaCantidad ?? MAX_SERIE) - 1;
    if (limite < 0 || limite >= MAX_SERIE || fin < origen.fecha.getTime()) {
      throw new BadRequestException('El rango o la cantidad de la serie no es válido');
    }

    const turnos = [...(dto.recurrenciaDetalle ?? [])];
    if (!turnos.length) {
      if (!dias.length || dias.some((dia) => !Number.isInteger(dia) || dia < 0 || dia > 6)) {
        throw new BadRequestException('Seleccione días válidos para la serie');
      }
      for (let t = origen.fecha.getTime() + DIA_MS; t <= fin && turnos.length < limite; t += DIA_MS) {
        const fecha = new Date(t);
        const dia = fecha.getUTCDay();
        if (dias.includes(dia)) {
          const horario = dto.recurrenciaHorarios?.[String(dia)];
          turnos.push({ fecha: fecha.toISOString().slice(0, 10), horaInicio: horario?.horaInicio ?? origen.horaInicio, horaFin: horario?.horaFin ?? origen.horaFin });
        }
      }
    }
    if (turnos.length > limite) throw new BadRequestException('La serie supera la cantidad de citas permitida');

    const ids: string[] = [];
    for (const turno of turnos) {
      const fecha = parseEcDate(turno.fecha);
      const horaInicio = normalizeTime(turno.horaInicio);
      const horaFin = normalizeTime(turno.horaFin);
      const duracionMinutos = validarIntervaloCita(horaInicio, horaFin);
      if (!(fecha.getTime() > origen.fecha.getTime() && fecha.getTime() <= fin)) {
        throw new BadRequestException('Fecha u horario fuera del rango de la serie');
      }
      await this.conflicts.validarConflictos(origen.especialistaId, origen.pacienteId, turno.fecha, horaInicio, horaFin, undefined, tx, origen.atendidaPorId ?? undefined);
      const creada = await tx.cita.create({ select: { id: true }, data: {
        especialistaId: origen.especialistaId, pacienteId: origen.pacienteId, fecha, horaInicio, horaFin, duracionMinutos,
        especialidad: origen.especialidad, lugar: origen.lugar, motivo: origen.motivo, notaAdmin: origen.notaAdmin,
        tipo: origen.tipo, protocoloId: origen.protocoloId, atendidaPorId: origen.atendidaPorId,
        esRecurrente: true, recurrenciaDiaSemana: origen.recurrenciaDiaSemana,
        recurrenciaDiasSemana: origen.recurrenciaDiasSemana, recurrenciaCantidad: origen.recurrenciaCantidad,
        recurrenciaFechaFin: origen.recurrenciaFechaFin, citaOrigenId: origen.id,
      } });
      ids.push(creada.id);
    }
    return ids;
  }
}
