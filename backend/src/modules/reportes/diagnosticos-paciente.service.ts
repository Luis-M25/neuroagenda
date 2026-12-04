import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { ecDateRange } from '../../common/utils/date-ec.utils';
import { HceService } from '../hce/hce.service';
import type {
  DiagnosticosPacienteQueryDto, DiagnosticosPdfQueryDto, PacientesPorDiagnosticoQueryDto, RangoDiagnosticosDto,
} from './dto/reportes-query.dto';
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
  if (fechaInicio > fechaFin) {
    throw new BadRequestException('La fecha Hasta debe ser igual o posterior a la fecha Desde');
  }
  return {
    ...(pacienteId ? { consulta: { pacienteId } } : {}),
    activo: true,
    createdAt: { gte: ecDateRange(fechaInicio).gte, lt: ecDateRange(fechaFin).lt },
  };
}

type GrupoDiagnosticos = {
  sistema: string | null;
  codigo: string | null;
  especialidad: string | null;
  estado: string | null;
  pacientes: number;
  esTotal: boolean;
};

const datosPaciente = { id: true, nombres: true, apellidos: true, numeroIdentificacion: true } as const;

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

  async resumir({ fechaInicio, fechaFin }: RangoDiagnosticosDto) {
    const { createdAt } = filtroDiagnosticos(fechaInicio, fechaFin);
    const grupos = await this.prisma.$queryRaw<GrupoDiagnosticos[]>`
      WITH registros AS (
        SELECT h."pacienteId", d.sistema, UPPER(COALESCE(NULLIF(d.codigo, ''), d."codigoCIE10")) AS codigo,
               COALESCE(NULLIF(BTRIM(c.especialidad), ''), NULLIF(BTRIM(e.especialidad), ''), 'Sin especialidad') AS especialidad,
               d.estado
        FROM "Diagnostico" d
        JOIN "ConsultaHCE" h ON h.id = d."consultaId"
        LEFT JOIN "Cita" c ON c.id = h."citaId"
        JOIN "Especialista" e ON e.id = h."especialistaId"
        WHERE d.activo
          AND d."createdAt" >= (${createdAt.gte.toISOString()}::timestamptz AT TIME ZONE 'UTC')
          AND d."createdAt" < (${createdAt.lt.toISOString()}::timestamptz AT TIME ZONE 'UTC')
      )
      SELECT sistema, codigo, especialidad, estado, COUNT(DISTINCT "pacienteId")::int AS pacientes,
             GROUPING(sistema, codigo, especialidad, estado) = 15 AS "esTotal"
      FROM registros
      GROUP BY GROUPING SETS ((), (sistema, codigo), (especialidad), (estado))
    `;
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
    const totalPeriodo = grupos.find((grupo) => grupo.esTotal)?.pacientes ?? 0;
    return { totalPeriodo, diagnosticos, especialidades: agrupar('especialidad'), estados: agrupar('estado') };
  }

  private catalogoPorCodigo() {
    return new Map<string, string>(['CIE10', 'DSM5'].flatMap((sistema) =>
      this.hce.getDiagnosticosCatalog(sistema)
        .map(({ codigo, descripcion }) => [`${sistema}:${codigo.toUpperCase()}`, descripcion] as const),
    ));
  }

  async consultarPacientesPorDiagnostico(query: PacientesPorDiagnosticoQueryDto) {
    const { fechaInicio, fechaFin, codigo, sistema, page, limit } = query;
    const diagnosticosDelPeriodo = filtroDiagnosticos(fechaInicio, fechaFin);
    const codigoExacto = { equals: codigo, mode: 'insensitive' } as const;
    const coincidencia: Prisma.DiagnosticoWhereInput = {
      ...diagnosticosDelPeriodo,
      sistema,
      OR: [
        { codigo: codigoExacto },
        { codigoCIE10: codigoExacto, OR: [{ codigo: null }, { codigo: '' }] },
      ],
    };
    const where: Prisma.PacienteWhereInput = {
      consultasHCE: { some: { diagnosticos: { some: coincidencia } } },
    };
    const [totalPeriodo, total, items] = await this.prisma.$transaction([
      this.prisma.paciente.count({ where: { consultasHCE: { some: { diagnosticos: { some: diagnosticosDelPeriodo } } } } }),
      this.prisma.paciente.count({ where }),
      this.prisma.paciente.findMany({
        where,
        select: datosPaciente,
        orderBy: [{ apellidos: 'asc' }, { nombres: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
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
