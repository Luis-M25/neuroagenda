import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ecDateRange } from '../../common/utils/date-ec.utils';
import type { FiltrosDiagnosticosDto } from './dto/reportes-query.dto';

export function periodoDiagnosticos(fechaInicio: string, fechaFin: string) {
  if (fechaInicio > fechaFin) {
    throw new BadRequestException('La fecha Hasta debe ser igual o posterior a la fecha Desde');
  }
  return { gte: ecDateRange(fechaInicio).gte, lt: ecDateRange(fechaFin).lt };
}

export function registrosDiagnosticos(filtros: FiltrosDiagnosticosDto) {
  const { fechaInicio, fechaFin, especialidad, especialistaId, sistemaFiltro, estado, firma, sistema, codigo } = filtros;
  if (Boolean(sistema) !== Boolean(codigo?.trim())) {
    throw new BadRequestException('Selecciona el sistema y código del diagnóstico juntos');
  }
  if (sistema && sistemaFiltro && sistema !== sistemaFiltro) {
    throw new BadRequestException('El diagnóstico no pertenece al sistema seleccionado');
  }
  const rango = periodoDiagnosticos(fechaInicio, fechaFin);
  return Prisma.sql`
    WITH registros AS (
      SELECT h."pacienteId", h."especialistaId", CONCAT_WS(' ', e.apellidos, e.nombres) AS especialista,
             d.sistema, UPPER(BTRIM(COALESCE(NULLIF(BTRIM(d.codigo), ''), d."codigoCIE10"))) AS codigo,
             COALESCE(NULLIF(BTRIM(c.especialidad), ''), NULLIF(BTRIM(e.especialidad), ''), 'Sin especialidad') AS especialidad,
             d.estado, h.firmada
      FROM "Diagnostico" d
      JOIN "ConsultaHCE" h ON h.id = d."consultaId"
      LEFT JOIN "Cita" c ON c.id = h."citaId"
      JOIN "Especialista" e ON e.id = h."especialistaId"
      WHERE d.activo
        AND d."createdAt" >= (${rango.gte.toISOString()}::timestamptz AT TIME ZONE 'UTC')
        AND d."createdAt" < (${rango.lt.toISOString()}::timestamptz AT TIME ZONE 'UTC')
    ), base AS (
      SELECT * FROM registros WHERE TRUE
        ${especialidad ? Prisma.sql`AND especialidad = ${especialidad}` : Prisma.empty}
        ${especialistaId ? Prisma.sql`AND "especialistaId" = ${especialistaId}` : Prisma.empty}
        ${sistemaFiltro ? Prisma.sql`AND sistema = ${sistemaFiltro}` : Prisma.empty}
        ${estado ? Prisma.sql`AND estado = ${estado}` : Prisma.empty}
        ${firma ? Prisma.sql`AND firmada = ${firma === 'FIRMADA'}` : Prisma.empty}
    ), coincidencias AS (
      SELECT * FROM base
      ${sistema && codigo ? Prisma.sql`WHERE sistema = ${sistema} AND codigo = UPPER(BTRIM(${codigo}))` : Prisma.empty}
    )
  `;
}
