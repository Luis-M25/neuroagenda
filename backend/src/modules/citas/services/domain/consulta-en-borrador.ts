import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '../../../../generated/prisma/client';

// Todo lo que puede colgar de una consulta salvo los signos vitales, que los toma el triaje.
export const CONSULTA_CON_CONTENIDO = {
  _count: {
    select: {
      diagnosticos: true, prescripciones: true, evoluciones: true, pedidos: true, consentimientos: true,
      examenes: true, indicaciones: true, recetas: true, certificados: true, derivaciones: true,
    },
  },
  examenMental: true, historiaFamiliar: true, evaluacionEspecializada: true, evaluacionNeuroconductual: true,
  evaluacionNeuropsicometrica: true, discusionDiagnostica: true, planTratamiento: true, optometriaInforme: true,
} satisfies Prisma.ConsultaHCEInclude;

// Datos de identificación y cierre que existen aunque nadie haya escrito nada.
const METADATOS = new Set([
  'id', 'pacienteId', 'citaId', 'especialistaId', 'firmada', 'firmadaEn', 'archivoPdfUrl', 'numeroConsulta', 'createdAt', 'updatedAt',
]);

function tieneContenido(consulta: object): boolean {
  return Object.entries(consulta).some(([clave, valor]) => {
    if (METADATOS.has(clave) || valor === null || valor === undefined || valor === false) return false;
    if (clave === '_count') return Object.values(valor as Record<string, number>).some((n) => n > 0);
    if (Array.isArray(valor)) return valor.length > 0;
    if (typeof valor === 'string') return !!valor.trim() && valor !== 'NO_EVALUADO';
    return true;
  });
}

/** Consulta sin firmar en la que el especialista ya escribió: no puede perderse ni cambiar de manos. */
export function esBorradorClinico(consulta: { firmada?: boolean } | null | undefined): boolean {
  return !!consulta && !consulta.firmada && tieneContenido(consulta);
}

/**
 * La consulta acompaña a su cita al reagendarla, con sus signos de triaje, para continuarla el nuevo día.
 * Si cambia de especialista solo puede hacerlo cuando nadie ha escrito en ella todavía.
 * Devuelve el id de la consulta trasladada o `null` si la cita no tenía.
 */
export async function trasladarConsulta(
  tx: Prisma.TransactionClient,
  citaOrigenId: string,
  citaDestinoId: string,
  especialista: { id: string; cambia: boolean },
): Promise<string | null> {
  const consulta = await tx.consultaHCE.findUnique({ where: { citaId: citaOrigenId }, include: CONSULTA_CON_CONTENIDO });
  if (!consulta) return null;
  if (consulta.firmada) {
    throw new BadRequestException('La consulta de esta cita ya está firmada: márquela como atendida en lugar de reagendarla');
  }
  if (especialista.cambia && tieneContenido(consulta)) {
    throw new BadRequestException(
      'La cita tiene una consulta en borrador: reagéndela con el mismo especialista o pida que la firme',
    );
  }

  let numeracion = {};
  if (especialista.cambia) {
    const { _max } = await tx.consultaHCE.aggregate({
      where: { pacienteId: consulta.pacienteId, especialistaId: especialista.id },
      _max: { numeroConsulta: true },
    });
    numeracion = { especialistaId: especialista.id, numeroConsulta: (_max.numeroConsulta ?? 0) + 1 };
  }
  await tx.consultaHCE.update({ where: { id: consulta.id }, data: { citaId: citaDestinoId, ...numeracion } });
  return consulta.id;
}
