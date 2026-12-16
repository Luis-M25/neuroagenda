import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client';
import type { PrismaService } from '../../common/prisma.service';

const LECTURA_TOTAL = ['ADMIN', 'AUDITOR'];
const CON_EVOLUCIONES = ['ADMIN', 'ADMISION_PRINCIPAL', 'AUDITOR'];
const DATOS_CLINICOS = [
  'antecedentes',
  'ocupacionesEscolaridad',
  'actividadesFuncionales',
  'ocupacionesEscolaridadNino',
  'actividadesFuncionalesNino',
  'signosVitales',
  'vacunas',
  'consultasHCE',
];

export function lecturaTotal(userRol?: string): boolean {
  if (!userRol) return true;
  return LECTURA_TOTAL.includes(userRol);
}

export function puedeVerEvoluciones(userRol?: string): boolean {
  if (!userRol) return true;
  return CON_EVOLUCIONES.includes(userRol);
}

export async function assertPuedeVerPaciente(
  prisma: Prisma.TransactionClient,
  pacienteId: string,
  userId?: string,
  userRol?: string,
): Promise<void> {
  if (!userRol || lecturaTotal(userRol)) return;
  if (['ADMISION_PRINCIPAL', 'ADMISION', 'ENFERMERO'].includes(userRol)) return;

  if (userRol === 'ESPECIALISTA') {
    const esp = await prisma.especialista.findUnique({
      where: { usuarioId: userId },
      select: { id: true },
    });
    if (!esp) throw new ForbiddenException('No autorizado');

    const cita = await prisma.cita.findFirst({
      where: { pacienteId, especialistaId: esp.id, estado: { not: 'CANCELADA' } },
      select: { id: true },
    });
    if (!cita) {
      throw new ForbiddenException('El paciente no tiene cita asignada a este especialista');
    }
    return;
  }

  throw new ForbiddenException('Rol no autorizado para ver historia clínica');
}

export function filtrarHistorial(paciente: any, userId?: string, userRol?: string): any {
  if (!userRol || lecturaTotal(userRol) || userRol === 'ADMISION_PRINCIPAL') return paciente;

  const copia = { ...paciente };
  if (userRol === 'ENFERMERO') {
    for (const clave of ['antecedentes', 'ocupacionesEscolaridad', 'actividadesFuncionales', 'ocupacionesEscolaridadNino', 'actividadesFuncionalesNino', 'consultasHCE']) {
      copia[clave] = [];
    }
    copia.datosClinicosOcultos = true;
    return copia;
  }

  if (userRol === 'ADMISION') {
    for (const clave of DATOS_CLINICOS) copia[clave] = [];
    delete copia.grupoSanguineo;
    delete copia.alergias;
    delete copia.enfermedadesPreexistentes;
    copia.datosClinicosOcultos = true;
    return copia;
  }

  if (userRol === 'ESPECIALISTA') {
    copia.consultasHCE = (paciente.consultasHCE || []).map((c: any) =>
      c.especialista?.usuarioId === userId
        ? c
        : { ...c, evoluciones: [], evolucionesOcultas: true },
    );
    return copia;
  }

  throw new ForbiddenException('Rol no autorizado para ver historia clínica');
}

export function filtrarConsulta(consulta: any, userId?: string, userRol?: string): any {
  if (!userRol || lecturaTotal(userRol) || userRol === 'ADMISION_PRINCIPAL') return consulta;

  if (userRol === 'ESPECIALISTA') {
    if (consulta.especialista?.usuarioId !== userId) {
      throw new ForbiddenException('No autorizado para ver esta consulta');
    }
    return consulta;
  }

  if (userRol === 'ENFERMERO') {
    return {
      id: consulta.id,
      paciente: consulta.paciente,
      especialista: consulta.especialista,
      cita: consulta.cita,
      estado: consulta.estado,
      createdAt: consulta.createdAt,
      signosVitales: consulta.signosVitales,
      diagnosticos: [],
      prescripciones: [],
      evoluciones: [],
      pedidos: [],
      evaluacionNeuroconductual: null,
      evaluacionNeuropsicometrica: null,
      discusionDiagnostica: null,
      planTratamiento: [],
      optometriaInforme: null,
      datosClinicosOcultos: true,
    };
  }

  if (userRol === 'ADMISION') {
    const { grupoSanguineo, alergias, ...paciente } = consulta.paciente ?? {};
    return {
      id: consulta.id,
      paciente,
      especialista: consulta.especialista,
      cita: consulta.cita,
      estado: consulta.estado,
      createdAt: consulta.createdAt,
      datosClinicosOcultos: true,
    };
  }

  throw new ForbiddenException('Rol no autorizado para ver esta consulta');
}

export async function assertPuedeDescargarConsulta(
  prisma: PrismaService,
  consultaId: string,
  userId?: string,
  userRol?: string,
): Promise<void> {
  if (!userRol || lecturaTotal(userRol) || userRol === 'ADMISION_PRINCIPAL') return;
  if (userRol !== 'ESPECIALISTA') {
    throw new ForbiddenException('No autorizado para descargar esta historia clínica');
  }

  const consulta = await prisma.consultaHCE.findUnique({
    where: { id: consultaId },
    select: { especialista: { select: { usuarioId: true } } },
  });
  if (!consulta) throw new NotFoundException('Consulta no encontrada');
  if (consulta.especialista?.usuarioId !== userId) {
    throw new ForbiddenException('No autorizado para descargar esta historia clínica');
  }
}

// El bloqueo y el incremento de versión duran hasta que se confirma la escritura clínica.
export async function bloquearConsultaEditable(tx: Prisma.TransactionClient, consultaId: string) {
  const actualizadas = await tx.$executeRaw`
    UPDATE "ConsultaHCE"
    SET "updatedAt" = GREATEST("updatedAt" + interval '1 millisecond', clock_timestamp() AT TIME ZONE 'UTC')
    WHERE id = ${consultaId} AND NOT firmada
  `;
  if (actualizadas) return;
  const consulta = await tx.consultaHCE.findUnique({ where: { id: consultaId }, select: { id: true } });
  if (!consulta) throw new NotFoundException('Consulta no encontrada');
  throw new ConflictException({ code: 'HC_CERRADA', message: 'La consulta ya fue firmada' });
}

export function escribirConsultaEditable<T>(
  prisma: PrismaService,
  consultaId: string,
  escribir: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  return prisma.$transaction(async (tx) => {
    await bloquearConsultaEditable(tx, consultaId);
    return escribir(tx);
  });
}
