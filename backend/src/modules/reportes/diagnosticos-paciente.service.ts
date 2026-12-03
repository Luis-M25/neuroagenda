import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma.service';
import { ecDateRange } from '../../common/utils/date-ec.utils';
import type { DiagnosticosPacienteQueryDto, DiagnosticosPdfQueryDto } from './dto/reportes-query.dto';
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

function filtroDiagnosticos(fechaInicio: string, fechaFin: string, pacienteId?: string): Prisma.DiagnosticoWhereInput {
  if (fechaInicio > fechaFin) {
    throw new BadRequestException('La fecha Hasta debe ser igual o posterior a la fecha Desde');
  }
  return {
    ...(pacienteId ? { consulta: { pacienteId } } : {}),
    activo: true,
    createdAt: { gte: ecDateRange(fechaInicio).gte, lt: ecDateRange(fechaFin).lt },
  };
}

const datosPaciente = { id: true, nombres: true, apellidos: true, numeroIdentificacion: true } as const;

@Injectable()
export class DiagnosticosPacienteService {
  constructor(private readonly prisma: PrismaService) {}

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
