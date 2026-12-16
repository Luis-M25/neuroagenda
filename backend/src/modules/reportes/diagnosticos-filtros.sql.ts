import { BadRequestException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { ecDateRange } from '../../common/utils/date-ec.utils';
import type { FiltrosDiagnosticosDto } from './dto/reportes-query.dto';

export function periodoDiagnosticos(fechaInicio: string, fechaFin: string) {
  if (fechaInicio > fechaFin) {
    throw new BadRequestException('La fecha Hasta debe ser igual o posterior a la fecha Desde');
  }
  return { gte: ecDateRange(fechaInicio).gte, lt: ecDateRange(fechaFin).lt };
}

/** Lee la lista de diagnósticos elegidos ([[sistema, código, variante], ...]) y rechaza cualquier otro formato. */
export function leerSeleccion(texto?: string): Array<[string, string, string]> {
  if (!texto) return [];
  let valor: unknown;
  try { valor = JSON.parse(texto); } catch { valor = undefined; }
  const valida = Array.isArray(valor) && valor.length <= 200 && valor.every((fila) =>
    Array.isArray(fila) && fila.length === 3 && fila.every((parte) => typeof parte === 'string' && parte.length <= 500));
  if (!valida) throw new BadRequestException('La selección de diagnósticos no es válida');
  return valor as Array<[string, string, string]>;
}

export function registrosDiagnosticos(filtros: FiltrosDiagnosticosDto, analitica?: { codigosDsmRepetidos: string[] }) {
  const { fechaInicio, fechaFin, especialidad, especialistaId, sistemaFiltro, estado, firma, sistema, codigo } = filtros;
  if (Boolean(sistema) !== Boolean(codigo?.trim()) || (!codigo && filtros.variante !== undefined)) {
    throw new BadRequestException('Seleccione el sistema y el código del diagnóstico juntos');
  }
  if (sistema && sistemaFiltro && sistema !== sistemaFiltro) {
    throw new BadRequestException('El diagnóstico no pertenece al sistema seleccionado');
  }
  const rango = periodoDiagnosticos(fechaInicio, fechaFin);
  const seleccion = leerSeleccion(filtros.diagnosticos);
  const codigoNormalizado = Prisma.sql`UPPER(BTRIM(COALESCE(NULLIF(BTRIM(d.codigo), ''), d."codigoCIE10")))`;
  const repetidos = analitica?.codigosDsmRepetidos ?? [];
  const variante = repetidos.length
    ? Prisma.sql`CASE WHEN d.sistema = 'DSM5' AND ${codigoNormalizado} IN (${Prisma.join(repetidos)})
        THEN LOWER(BTRIM(d.descripcion)) ELSE '' END`
    : Prisma.sql`''::text`;
  const edad = Prisma.sql`EXTRACT(YEAR FROM AGE(${fechaFin}::date, p."fechaNacimiento"::date))::int`;
  const incluirDemografia = Boolean(analitica || filtros.genero || filtros.grupoEtario);
  return Prisma.sql`
    WITH registros AS (
      SELECT h."pacienteId", h."especialistaId", CONCAT_WS(' ', e.apellidos, e.nombres) AS especialista,
             d.id, d.descripcion, d."createdAt" AS fecha, d.sistema, ${codigoNormalizado} AS codigo, ${variante} AS variante,
             COALESCE(NULLIF(BTRIM(c.especialidad), ''), NULLIF(BTRIM(e.especialidad), ''), 'Sin especialidad') AS especialidad,
             d.estado, d.tipo, h.firmada
             ${incluirDemografia ? Prisma.sql`,
               COALESCE(NULLIF(UPPER(BTRIM(p.genero)), ''), 'Sin información') AS genero,
               CASE WHEN p."fechaNacimiento"::date <= ${fechaFin}::date THEN ${edad} END AS edad,
               CASE WHEN p."fechaNacimiento" IS NULL OR p."fechaNacimiento"::date > ${fechaFin}::date THEN 'sin-dato'
                    WHEN ${edad} <= 5 THEN '0-5' WHEN ${edad} <= 11 THEN '6-11' WHEN ${edad} <= 17 THEN '12-17'
                    WHEN ${edad} <= 29 THEN '18-29' WHEN ${edad} <= 59 THEN '30-59' ELSE '60+' END AS "grupoEtario"
             ` : Prisma.empty}
      FROM "Diagnostico" d
      JOIN "ConsultaHCE" h ON h.id = d."consultaId"
      LEFT JOIN "Cita" c ON c.id = h."citaId"
      JOIN "Especialista" e ON e.id = h."especialistaId"
      ${incluirDemografia ? Prisma.sql`JOIN "Paciente" p ON p.id = h."pacienteId"` : Prisma.empty}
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
        ${filtros.genero ? Prisma.sql`AND genero = ${filtros.genero}` : Prisma.empty}
        ${filtros.grupoEtario ? Prisma.sql`AND "grupoEtario" = ${filtros.grupoEtario}` : Prisma.empty}
        ${filtros.tipoDiagnostico ? Prisma.sql`AND tipo = ${filtros.tipoDiagnostico}` : Prisma.empty}
    ), coincidencias AS (
      SELECT * FROM base WHERE TRUE
      ${sistema && codigo ? Prisma.sql`AND sistema = ${sistema} AND codigo = UPPER(BTRIM(${codigo}))` : Prisma.empty}
      ${sistema && codigo && filtros.variante !== undefined ? Prisma.sql`AND variante = ${filtros.variante}` : Prisma.empty}
      ${seleccion.length ? Prisma.sql`AND EXISTS (SELECT 1 FROM jsonb_array_elements(${JSON.stringify(seleccion)}::jsonb) AS m(valor)
        WHERE m.valor->>0 = sistema AND m.valor->>1 = codigo AND m.valor->>2 = variante)` : Prisma.empty}
    )
  `;
}
