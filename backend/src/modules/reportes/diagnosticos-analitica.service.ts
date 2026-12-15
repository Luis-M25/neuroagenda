import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { HceService } from '../hce/hce.service';
import type { FiltrosDiagnosticosDto, OpcionesDiagnosticosQueryDto, PacientesPorDiagnosticoQueryDto } from './dto/reportes-query.dto';
import { registrosDiagnosticos } from './diagnosticos-filtros.sql';
import { periodosDiagnosticos, unidadSql } from './diagnosticos-periodos';

type Codigo = { sistema: string; codigo: string; variante: string; descripcion: string };
type Conteos = { pacientes: number; registros: number; confirmados: number; presuntivos: number };
type FilaAnalitica = Conteos & Partial<Codigo> & {
  dimension: string; nombre?: string; id?: string; valor?: number | null;
};
type Registro = {
  id: string; fecha: string; paciente: string; identificacion: string; sistema: string; codigo: string; variante: string;
  descripcion: string; especialidad: string; especialista: string; estado: string; firmada: boolean;
};

const conteos = Prisma.sql`COUNT(DISTINCT "pacienteId")::int AS pacientes, COUNT(*)::int AS registros,
  COUNT(*) FILTER (WHERE estado = 'DEFINITIVO')::int AS confirmados,
  COUNT(*) FILTER (WHERE estado = 'PRESUNTIVO')::int AS presuntivos`;
const columnasRegistro = Prisma.sql`r.id, to_char(r.fecha, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS fecha,
  CONCAT_WS(', ', p.apellidos, p.nombres) AS paciente, p."numeroIdentificacion" AS identificacion,
  r.sistema, r.codigo, r.variante, r.descripcion, r.especialidad, r.especialista, r.estado, r.firmada`;
const cero: Conteos = { pacientes: 0, registros: 0, confirmados: 0, presuntivos: 0 };
const normalizar = (valor: string) => valor.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const clave = (fila: Pick<Codigo, 'sistema' | 'codigo' | 'variante'>) => JSON.stringify([fila.sistema, fila.codigo, fila.variante]);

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

@Injectable()
export class DiagnosticosAnaliticaService {
  private nombres?: Map<string, string>;
  private repetidos: string[] = [];

  constructor(private readonly prisma: PrismaService, private readonly hce: HceService) {}

  private catalogo() {
    if (this.nombres) return this.nombres;
    const dsm = this.hce.getDiagnosticosCatalog('DSM5');
    const frecuencias = new Map<string, number>();
    for (const { codigo } of dsm) {
      const normalizado = codigo.trim().toUpperCase();
      frecuencias.set(normalizado, (frecuencias.get(normalizado) ?? 0) + 1);
    }
    this.repetidos = Array.from(frecuencias).filter(([, cantidad]) => cantidad > 1).map(([codigo]) => codigo);
    this.nombres = new Map();
    for (const [sistema, filas] of [['CIE10', this.hce.getDiagnosticosCatalog('CIE10')], ['DSM5', dsm]] as const) {
      for (const fila of filas) {
        const codigo = fila.codigo.trim().toUpperCase();
        const variante = sistema === 'DSM5' && this.repetidos.includes(codigo) ? fila.descripcion.trim().toLowerCase() : '';
        this.nombres.set(clave({ sistema, codigo, variante }), fila.descripcion);
      }
    }
    return this.nombres;
  }

  private registros(filtros: FiltrosDiagnosticosDto) {
    this.catalogo();
    return registrosDiagnosticos(filtros, { codigosDsmRepetidos: this.repetidos });
  }

  private nombre(fila: Codigo) {
    return this.catalogo().get(clave(fila)) ?? (fila.descripcion || 'Sin nombre catalogado');
  }

  private async validarSeleccion(filtros: FiltrosDiagnosticosDto) {
    if (!filtros.especialidad && !filtros.especialistaId && !filtros.codigo) return;
    const { especialidad, especialistaId, sistema, codigo, variante, fechaInicio, fechaFin } = filtros;
    const requiereVariante = sistema === 'DSM5' && codigo && this.repetidos.includes(codigo.trim().toUpperCase());
    if (variante && !requiereVariante) throw new BadRequestException('La variante diagnóstica no existe');
    const [existentes] = await this.prisma.$queryRaw<Array<{ especialidad: boolean; especialista: boolean; diagnostico: boolean }>>(Prisma.sql`
      ${this.registros({ fechaInicio, fechaFin })}
      SELECT
        ${especialidad ? Prisma.sql`EXISTS (SELECT 1 FROM "Especialidad" WHERE nombre = ${especialidad})
          OR EXISTS (SELECT 1 FROM registros WHERE especialidad = ${especialidad})` : Prisma.sql`TRUE`} AS especialidad,
        ${especialistaId ? Prisma.sql`EXISTS (SELECT 1 FROM "Especialista" WHERE id = ${especialistaId})` : Prisma.sql`TRUE`} AS especialista,
        ${sistema && codigo ? Prisma.sql`EXISTS (SELECT 1 FROM "Diagnostico" d WHERE d.sistema = ${sistema}
          AND UPPER(BTRIM(COALESCE(NULLIF(BTRIM(d.codigo), ''), d."codigoCIE10"))) = ${codigo.trim().toUpperCase()}
          ${variante !== undefined && requiereVariante
            ? Prisma.sql`AND LOWER(BTRIM(d.descripcion)) = ${variante}` : Prisma.empty})` : Prisma.sql`TRUE`} AS diagnostico
    `);
    const catalogado = sistema && codigo && Array.from(this.catalogo().keys()).some((key) =>
      variante !== undefined ? key === clave({ sistema, codigo: codigo.trim().toUpperCase(), variante })
        : key.startsWith(JSON.stringify([sistema, codigo.trim().toUpperCase()]).slice(0, -1) + ','));
    if (!existentes.especialidad || !existentes.especialista || (!existentes.diagnostico && !catalogado)) {
      throw new BadRequestException('La especialidad, el especialista o el diagnóstico seleccionado no existe');
    }
  }

  async filtroValidado(filtros: FiltrosDiagnosticosDto) {
    const sql = this.registros(filtros);
    await this.validarSeleccion(filtros);
    return sql;
  }

  async opciones(query: OpcionesDiagnosticosQueryDto) {
    const { fechaInicio, fechaFin, sistemaFiltro, q = '', vista } = query;
    if (vista === 'buscar') {
      if (q.trim().length < 2) return [];
      const busqueda = normalizar(q);
      const catalogo = this.catalogo();
      const nombres = Array.from(catalogo)
        .filter(([id, nombre]) => normalizar(nombre).includes(busqueda) || normalizar(JSON.parse(id)[1]).includes(busqueda))
        .map(([id]) => id);
      const filas = await this.prisma.$queryRaw<Codigo[]>(Prisma.sql`
        ${this.registros({ fechaInicio, fechaFin, sistemaFiltro })}
        SELECT sistema, codigo, variante, MIN(descripcion) AS descripcion FROM coincidencias
        WHERE sistema IN ('CIE10', 'DSM5') AND codigo <> ''
          AND (STRPOS(LOWER(codigo), ${busqueda}) > 0 OR STRPOS(LOWER(descripcion), ${q.trim().toLowerCase()}) > 0
            ${nombres.length ? Prisma.sql`OR EXISTS (SELECT 1 FROM jsonb_array_elements(${JSON.stringify(nombres.map((id) => JSON.parse(id)))}::jsonb) AS m(valor)
              WHERE m.valor->>0 = sistema AND m.valor->>1 = codigo AND m.valor->>2 = variante)` : Prisma.empty})
        GROUP BY sistema, codigo, variante ORDER BY (codigo = ${q.trim().toUpperCase()}) DESC, sistema, codigo, variante LIMIT 24
      `);
      return filas.map((fila) => ({ sistema: fila.sistema, codigo: fila.codigo, variante: fila.variante, nombre: this.nombre(fila) }));
    }
    const sql = this.registros({ fechaInicio, fechaFin });
    const [especialistas, generos] = await Promise.all([
      this.prisma.$queryRaw<Array<{ id: string; nombre: string; especialidad: string }>>(Prisma.sql`
        ${sql}
        SELECT DISTINCT "especialistaId" AS id, especialista AS nombre, especialidad FROM base ORDER BY nombre, id, especialidad
      `),
      this.prisma.$queryRaw<Array<{ genero: string }>>(Prisma.sql`
        ${sql}
        SELECT DISTINCT genero FROM base ORDER BY genero
      `),
    ]);
    return {
      especialistas,
      especialidades: Array.from(new Set(especialistas.map((fila) => fila.especialidad))).sort((a, b) => a.localeCompare(b, 'es')),
      generos: generos.map((fila) => fila.genero),
    };
  }

  async resumen(filtros: FiltrosDiagnosticosDto) {
    const sql = await this.filtroValidado(filtros);
    const { agrupacion, periodos } = periodosDiagnosticos(filtros.fechaInicio, filtros.fechaFin, filtros.agrupacion);
    const [resultado] = await this.prisma.$queryRaw<Array<{ filas: FilaAnalitica[] }>>(Prisma.sql`
      ${sql}, pacientes_filtrados AS (
        SELECT DISTINCT "pacienteId", edad FROM coincidencias
      ), filas AS (
        SELECT to_jsonb(r) AS fila FROM (
          SELECT 'total' AS dimension, ${conteos} FROM coincidencias
          UNION ALL SELECT 'base', ${conteos} FROM base
        ) r
        UNION ALL SELECT to_jsonb(r) FROM (
          SELECT 'diagnostico' AS dimension, sistema, codigo, variante, MIN(descripcion) AS descripcion, ${conteos}
          FROM coincidencias WHERE sistema IN ('CIE10', 'DSM5') AND codigo <> '' GROUP BY sistema, codigo, variante
        ) r
        UNION ALL SELECT to_jsonb(r) FROM (
          SELECT CASE WHEN GROUPING(sistema) = 0 THEN 'sistema' WHEN GROUPING(estado) = 0 THEN 'estado'
              WHEN GROUPING(especialidad) = 0 THEN 'especialidad' WHEN GROUPING(especialista) = 0 THEN 'especialista'
              WHEN GROUPING(firmada) = 0 THEN 'firma' WHEN GROUPING(genero) = 0 THEN 'genero' ELSE 'edad' END AS dimension,
            COALESCE(sistema, estado, especialidad, especialista,
              CASE WHEN firmada THEN 'FIRMADA' WHEN NOT firmada THEN 'SIN_FIRMAR' END, genero, "grupoEtario") AS nombre,
            "especialistaId" AS id, ${conteos}
          FROM coincidencias GROUP BY GROUPING SETS ((sistema), (estado), (especialidad), ("especialistaId", especialista), (firmada), (genero), ("grupoEtario"))
        ) r
        UNION ALL SELECT to_jsonb(r) FROM (
          SELECT 'tendencia' AS dimension, sistema,
            to_char(date_trunc(${unidadSql[agrupacion]}::text, (fecha AT TIME ZONE 'UTC') AT TIME ZONE 'America/Guayaquil'), 'YYYY-MM-DD') AS nombre,
            COUNT(*)::int AS registros
          FROM coincidencias WHERE sistema IN ('CIE10', 'DSM5') GROUP BY sistema, 3
        ) r
        UNION ALL SELECT to_jsonb(r) FROM (
          SELECT 'categoria' AS dimension, LEFT(codigo, 3) AS nombre, ${conteos}
          FROM coincidencias WHERE sistema = 'CIE10' AND LENGTH(codigo) >= 3 GROUP BY LEFT(codigo, 3)
        ) r
        UNION ALL SELECT to_jsonb(r) FROM (
          SELECT CASE WHEN GROUPING(genero) = 0 THEN 'cruceGenero' ELSE 'cruceEdad' END AS dimension,
            sistema, codigo, variante, COALESCE(genero, "grupoEtario") AS nombre, ${conteos}
          FROM coincidencias WHERE sistema IN ('CIE10', 'DSM5') AND codigo <> ''
          GROUP BY sistema, codigo, variante, GROUPING SETS ((genero), ("grupoEtario"))
        ) r
        UNION ALL SELECT jsonb_build_object('dimension', 'promedio', 'valor', ROUND(AVG(edad), 1)) FROM pacientes_filtrados
      ) SELECT COALESCE(jsonb_agg(fila), '[]'::jsonb) AS filas FROM filas
    `);
    const grupos = new Map<string, FilaAnalitica[]>();
    for (const fila of resultado.filas) {
      const grupo = grupos.get(fila.dimension);
      if (grupo) grupo.push(fila);
      else grupos.set(fila.dimension, [fila]);
    }
    const totales = (dimension: string): Conteos => {
      const { pacientes, registros, confirmados, presuntivos } = grupos.get(dimension)?.[0] ?? cero;
      return { pacientes, registros, confirmados, presuntivos };
    };
    const general = totales('base');
    const total = totales('total');
    const diagnosticos = (grupos.get('diagnostico') ?? []).map((fila) => {
      const codigo = fila as FilaAnalitica & Codigo;
      return {
        id: clave(codigo), sistema: codigo.sistema, codigo: codigo.codigo, variante: codigo.variante, nombre: this.nombre(codigo),
        pacientes: fila.pacientes, registros: fila.registros, confirmados: fila.confirmados, presuntivos: fila.presuntivos,
      };
    }).sort((a, b) => b.pacientes - a.pacientes || a.id.localeCompare(b.id));
    const distribucion = (dimension: string) => (grupos.get(dimension) ?? []).map(({ nombre, pacientes, registros, id }) =>
      ({ nombre: nombre ?? 'Sin información', pacientes, registros, ...(id ? { id } : {}) }),
    ).sort((a, b) => b.registros - a.registros || a.nombre.localeCompare(b.nombre, 'es'));
    const cruce = (dimension: string) => (grupos.get(dimension) ?? []).map((fila) =>
      ({ id: clave(fila as Codigo), grupo: fila.nombre ?? 'Sin información', pacientes: fila.pacientes }));
    const tendencia = new Map((grupos.get('tendencia') ?? []).map((fila) => [`${fila.nombre}:${fila.sistema}`, fila.registros]));
    return {
      generadoEn: new Date().toISOString(), basePacientes: general.pacientes, total,
      diagnosticos, sistemas: distribucion('sistema'), estados: distribucion('estado'),
      especialidades: distribucion('especialidad'), especialistas: distribucion('especialista'), firmas: distribucion('firma'),
      categorias: distribucion('categoria').flatMap((fila) => {
        const nombre = this.catalogo().get(clave({ sistema: 'CIE10', codigo: fila.nombre, variante: '' }));
        return nombre ? [{ ...fila, nombre: `${fila.nombre} · ${nombre}` }] : [];
      }),
      agrupacion, tendencia: periodos.map(({ clave, desde, hasta }) => ({
        desde, hasta, cie10: tendencia.get(`${clave}:CIE10`) ?? 0, dsm5: tendencia.get(`${clave}:DSM5`) ?? 0,
      })),
      demografia: {
        porGenero: distribucion('genero'), porEdad: distribucion('edad'),
        edadPromedio: grupos.get('promedio')?.[0]?.valor ?? null,
        cruceEdad: cruce('cruceEdad'), cruceGenero: cruce('cruceGenero'),
      },
    };
  }

  /** Pacientes únicos por género y grupo etario para el sistema y los diagnósticos elegidos. */
  async demografia(filtros: FiltrosDiagnosticosDto) {
    const seleccion = leerSeleccion(filtros.diagnosticos);
    const sql = await this.filtroValidado(filtros);
    const [fila] = await this.prisma.$queryRaw<Array<{
      pacientes: number; edadPromedio: number | null;
      porGenero: Array<{ nombre: string; pacientes: number }>; porEdad: Array<{ nombre: string; pacientes: number }>;
    }>>(Prisma.sql`
      ${sql}, pacientes AS (
        SELECT DISTINCT "pacienteId", genero, edad, "grupoEtario" FROM coincidencias
        ${seleccion.length ? Prisma.sql`WHERE EXISTS (SELECT 1 FROM jsonb_array_elements(${JSON.stringify(seleccion)}::jsonb) AS m(valor)
          WHERE m.valor->>0 = sistema AND m.valor->>1 = codigo AND m.valor->>2 = variante)` : Prisma.empty}
      )
      SELECT (SELECT COUNT(*)::int FROM pacientes) AS pacientes,
        (SELECT ROUND(AVG(edad), 1)::float8 FROM pacientes) AS "edadPromedio",
        COALESCE((SELECT jsonb_agg(jsonb_build_object('nombre', genero, 'pacientes', n) ORDER BY n DESC, genero)
          FROM (SELECT genero, COUNT(*)::int AS n FROM pacientes GROUP BY genero) g), '[]'::jsonb) AS "porGenero",
        COALESCE((SELECT jsonb_agg(jsonb_build_object('nombre', "grupoEtario", 'pacientes', n))
          FROM (SELECT "grupoEtario", COUNT(*)::int AS n FROM pacientes GROUP BY "grupoEtario") e), '[]'::jsonb) AS "porEdad"
    `);
    return fila;
  }

  async listar(query: PacientesPorDiagnosticoQueryDto) {
    const { page, limit, registroId } = query;
    const sql = await this.filtroValidado(query);
    const [respuesta] = await this.prisma.$queryRaw<Array<{ total: number; items: Registro[] }>>(Prisma.sql`
      ${sql}, seleccion AS (
        SELECT * FROM coincidencias ${registroId ? Prisma.sql`WHERE id = ${registroId}` : Prisma.empty}
      ), pagina AS (
        SELECT ${columnasRegistro}
        FROM seleccion r JOIN "Paciente" p ON p.id = r."pacienteId"
        ORDER BY r.fecha DESC, r.id DESC LIMIT ${limit} OFFSET ${(page - 1) * limit}
      )
      SELECT (SELECT COUNT(*)::int FROM seleccion) AS total,
        COALESCE((SELECT jsonb_agg(to_jsonb(p) ORDER BY fecha DESC, id DESC) FROM pagina p), '[]'::jsonb) AS items
    `);
    return { ...respuesta, page, limit, items: respuesta.items.map((fila) => ({ ...fila, descripcion: this.nombre(fila) })) };
  }

  async exportarRegistros(filtros: FiltrosDiagnosticosDto) {
    const sql = await this.filtroValidado(filtros);
    return this.prisma.$transaction(async (tx) => {
      const filas: Registro[] = [];
      let ultimo: Pick<Registro, 'fecha' | 'id'> | undefined;
      while (true) {
        const bloque = await tx.$queryRaw<Registro[]>(Prisma.sql`
          ${sql}
          SELECT ${columnasRegistro}
          FROM coincidencias r JOIN "Paciente" p ON p.id = r."pacienteId"
          ${ultimo ? Prisma.sql`WHERE (r.fecha, r.id) < ((${ultimo.fecha}::timestamptz AT TIME ZONE 'UTC'), ${ultimo.id})` : Prisma.empty}
          ORDER BY r.fecha DESC, r.id DESC LIMIT 1000
        `);
        for (const fila of bloque) filas.push({ ...fila, descripcion: this.nombre(fila) });
        if (bloque.length < 1000) return filas;
        ultimo = bloque[bloque.length - 1];
      }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, timeout: 120_000 });
  }
}
