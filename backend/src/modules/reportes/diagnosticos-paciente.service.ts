import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { HceService } from '../hce/hce.service';
import type {
  DiagnosticosPacienteQueryDto, DiagnosticosPdfQueryDto, FiltrosDiagnosticosDto, PacientesPorDiagnosticoQueryDto, RangoDiagnosticosDto,
} from './dto/reportes-query.dto';
import { periodoDiagnosticos, registrosDiagnosticos } from './diagnosticos-filtros.sql';
import { sanitizeFilenamePart } from './reportes-agrupacion.helper';
import { buildDiagnosticosPdf, type PacientePdfHeader } from './reportes-pdf.builder';

const seleccionDiagnostico = {
  id: true, createdAt: true, codigo: true, codigoCIE10: true, sistema: true,
  descripcion: true, estado: true, tipo: true,
  consulta: { select: {
    firmada: true,
    cita: { select: { especialidad: true } },
    especialista: { select: { nombres: true, apellidos: true, especialidad: true } },
  } },
} satisfies Prisma.DiagnosticoSelect;

type Diagnostico = Prisma.DiagnosticoGetPayload<{ select: typeof seleccionDiagnostico }>;

function presentarDiagnostico({ id, createdAt, codigo, codigoCIE10, sistema, descripcion, estado, tipo, consulta }: Diagnostico) {
  return {
    id, fecha: createdAt, codigo: codigo || codigoCIE10, sistema: sistema || 'CIE10', descripcion, estado, tipo,
    firmada: consulta.firmada,
    especialidad: consulta.cita?.especialidad ?? consulta.especialista.especialidad,
    especialista: `${consulta.especialista.nombres} ${consulta.especialista.apellidos}`,
  };
}

function filtroDiagnosticos(fechaInicio: string, fechaFin: string, pacienteId?: string) {
  return {
    ...(pacienteId ? { consulta: { pacienteId } } : {}),
    activo: true,
    createdAt: periodoDiagnosticos(fechaInicio, fechaFin),
  };
}

type GrupoDiagnosticos = {
  sistema: string | null;
  codigo: string | null;
  especialidad: string | null;
  estado: string | null;
  pacientes: number;
  esTotal: boolean;
  esBase: boolean;
};

const datosPaciente = { id: true, nombres: true, apellidos: true, numeroIdentificacion: true } as const;
type PacienteReporte = Prisma.PacienteGetPayload<{ select: typeof datosPaciente }>;

@Injectable()
export class DiagnosticosPacienteService {
  constructor(private readonly prisma: PrismaService, private readonly hce: HceService) {}

  async consultar(pacienteId: string, { fechaInicio, fechaFin, page, limit }: DiagnosticosPacienteQueryDto) {
    const where = filtroDiagnosticos(fechaInicio, fechaFin, pacienteId);
    const [total, filas] = await this.prisma.$transaction([
      this.prisma.diagnostico.count({ where }),
      this.prisma.diagnostico.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: seleccionDiagnostico,
      }),
    ]);

    return { total, page, limit, items: filas.map(presentarDiagnostico) };
  }

  async listarCodigos({ fechaInicio, fechaFin }: RangoDiagnosticosDto) {
    const grupos = await this.prisma.diagnostico.groupBy({
      by: ['sistema', 'codigo', 'codigoCIE10'],
      where: filtroDiagnosticos(fechaInicio, fechaFin),
      orderBy: [{ sistema: 'asc' }, { codigo: 'asc' }, { codigoCIE10: 'asc' }],
    });
    const catalogo = this.catalogoPorCodigo();
    const codigos = new Map<string, { sistema: string; codigo: string; nombre: string | null }>();
    for (const grupo of grupos) {
      const codigo = (grupo.codigo || grupo.codigoCIE10).toUpperCase();
      if (!codigo.trim() || !['CIE10', 'DSM5'].includes(grupo.sistema)) continue;
      const clave = `${grupo.sistema}:${codigo}`;
      codigos.set(clave, { sistema: grupo.sistema, codigo, nombre: catalogo.get(clave) ?? null });
    }
    return [...codigos.values()].sort((a, b) =>
      a.sistema.localeCompare(b.sistema) || a.codigo.localeCompare(b.codigo, 'es', { numeric: true }));
  }

  async opciones({ fechaInicio, fechaFin }: RangoDiagnosticosDto) {
    const filas = await this.prisma.$queryRaw<Array<{
      especialidad: string | null;
      especialistaId: string | null;
      especialista: string | null;
      sistema: string | null;
      codigo: string | null;
    }>>(Prisma.sql`
      ${registrosDiagnosticos({ fechaInicio, fechaFin })}
      SELECT especialidad, "especialistaId", especialista, sistema, codigo
      FROM base
      GROUP BY GROUPING SETS ((especialidad, "especialistaId", especialista), (sistema, codigo))
    `);
    const catalogo = this.catalogoPorCodigo();
    const especialistas = filas.flatMap(({ especialidad, especialistaId, especialista }) =>
      especialidad && especialistaId && especialista ? [{ especialidad, id: especialistaId, nombre: especialista }] : [],
    ).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es') || a.id.localeCompare(b.id));
    const especialidades = [...new Set(especialistas.map((fila) => fila.especialidad))].sort((a, b) => a.localeCompare(b, 'es'));
    const diagnosticos = filas.flatMap(({ sistema, codigo }) =>
      (sistema === 'CIE10' || sistema === 'DSM5') && codigo
        ? [{ sistema, codigo, nombre: catalogo.get(`${sistema}:${codigo}`) ?? null }]
        : [],
    ).sort((a, b) => a.sistema.localeCompare(b.sistema) || a.codigo.localeCompare(b.codigo, 'es', { numeric: true }));
    return { especialidades, especialistas, diagnosticos };
  }

  async resumir(filtros: FiltrosDiagnosticosDto) {
    const grupos = await this.prisma.$queryRaw<GrupoDiagnosticos[]>(Prisma.sql`
      ${registrosDiagnosticos(filtros)}
      SELECT sistema, codigo, especialidad, estado, COUNT(DISTINCT "pacienteId")::int AS pacientes,
             GROUPING(sistema, codigo, especialidad, estado) = 15 AS "esTotal", FALSE AS "esBase"
      FROM coincidencias
      GROUP BY GROUPING SETS ((), (sistema, codigo), (especialidad), (estado))
      UNION ALL
      SELECT NULL, NULL, NULL, NULL, COUNT(DISTINCT "pacienteId")::int, FALSE, TRUE FROM base
    `);
    const catalogo = this.catalogoPorCodigo();
    const diagnosticos = grupos.flatMap(({ sistema, codigo, pacientes }) =>
      (sistema === 'CIE10' || sistema === 'DSM5') && codigo?.trim()
        ? [{ sistema, codigo, nombre: catalogo.get(`${sistema}:${codigo}`) ?? null, pacientes }]
        : [],
    ).sort((a, b) => b.pacientes - a.pacientes || a.codigo.localeCompare(b.codigo, 'es', { numeric: true })
      || a.sistema.localeCompare(b.sistema));
    const agrupar = (campo: 'especialidad' | 'estado') => grupos.flatMap((grupo) => {
      const nombre = grupo[campo];
      return nombre === null ? [] : [{ nombre, pacientes: grupo.pacientes }];
    }).sort((a, b) => b.pacientes - a.pacientes || a.nombre.localeCompare(b.nombre, 'es'));
    const totalPeriodo = grupos.find((grupo) => grupo.esBase)?.pacientes ?? 0;
    const totalCoincidencias = grupos.find((grupo) => grupo.esTotal)?.pacientes ?? 0;
    return { totalPeriodo, totalCoincidencias, diagnosticos, especialidades: agrupar('especialidad'), estados: agrupar('estado') };
  }

  private catalogoPorCodigo() {
    return new Map<string, string>(['CIE10', 'DSM5'].flatMap((sistema) =>
      this.hce.getDiagnosticosCatalog(sistema)
        .map(({ codigo, descripcion }) => [`${sistema}:${codigo.toUpperCase()}`, descripcion] as const),
    ));
  }

  async consultarPacientesPorDiagnostico(query: PacientesPorDiagnosticoQueryDto, sql = registrosDiagnosticos(query)) {
    const { page, limit } = query;
    const [resultado] = await this.prisma.$queryRaw<Array<{
      totalPeriodo: number; total: number; items: PacienteReporte[];
    }>>(Prisma.sql`
      ${sql}, pacientes AS (
        SELECT DISTINCT "pacienteId" FROM coincidencias
      ), pagina AS (
        SELECT p.id, p.nombres, p.apellidos, p."numeroIdentificacion"
        FROM pacientes ids JOIN "Paciente" p ON p.id = ids."pacienteId"
        ORDER BY p.apellidos, p.nombres, p.id
        LIMIT ${limit} OFFSET ${(page - 1) * limit}
      )
      SELECT (SELECT COUNT(DISTINCT "pacienteId")::int FROM base) AS "totalPeriodo",
             (SELECT COUNT(*)::int FROM pacientes) AS total,
             COALESCE((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.apellidos, p.nombres, p.id) FROM pagina p), '[]'::jsonb) AS items
    `);
    const { totalPeriodo, total, items } = resultado;
    return { totalPeriodo, total, porcentaje: totalPeriodo ? (total / totalPeriodo) * 100 : 0, items, page, limit };
  }

  async generarPdf({ fechaInicio, fechaFin, pacienteId }: DiagnosticosPdfQueryDto) {
    const where = filtroDiagnosticos(fechaInicio, fechaFin, pacienteId);
    const paciente = pacienteId ? await this.prisma.paciente.findUnique({
      where: { id: pacienteId }, select: datosPaciente,
    }) : null;
    if (pacienteId && !paciente) throw new NotFoundException('Paciente no encontrado');

    const filas = await this.prisma.diagnostico.findMany({
      where,
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        ...seleccionDiagnostico,
        consulta: { select: { ...seleccionDiagnostico.consulta.select, paciente: { select: datosPaciente } } },
      },
    });
    const grupos = new Map<string, { paciente: PacientePdfHeader; diagnosticos: ReturnType<typeof presentarDiagnostico>[] }>();
    for (const fila of filas) {
      const titular = fila.consulta.paciente;
      const grupo = grupos.get(titular.id);
      const diagnostico = presentarDiagnostico(fila);
      if (grupo) grupo.diagnosticos.push(diagnostico);
      else grupos.set(titular.id, { paciente: titular, diagnosticos: [diagnostico] });
    }
    const ordenados = [...grupos.values()].sort((a, b) =>
      a.paciente.apellidos.localeCompare(b.paciente.apellidos, 'es')
      || a.paciente.nombres.localeCompare(b.paciente.nombres, 'es')
      || a.paciente.numeroIdentificacion.localeCompare(b.paciente.numeroIdentificacion));
    const buffer = await buildDiagnosticosPdf({ paciente, grupos: ordenados, fechaInicio, fechaFin, total: filas.length });
    const nombre = paciente ? sanitizeFilenamePart(paciente.numeroIdentificacion) : 'todos';
    return { buffer, total: filas.length, pacientes: grupos.size, filename: `Diagnosticos_${nombre}_${fechaInicio}_${fechaFin}.pdf` };
  }
}
