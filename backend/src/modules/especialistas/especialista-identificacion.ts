import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../common/prisma.service';
import { validateCedulaEcuador } from '../../common/utils/cedula-ec.utils';
import type { IdentificacionEspecialistaDto } from './dto/create-especialista.dto';

const CAMPO = 'numeroIdentificacion';
const DOCUMENTO_DUPLICADO = 'Esta identificación ya está registrada en el sistema.';

function normalizarIdentificacion({ tipoIdentificacion, numeroIdentificacion }: IdentificacionEspecialistaDto) {
  const numero = numeroIdentificacion.trim().toUpperCase();
  if (tipoIdentificacion === 'CEDULA') {
    const { valid, message } = validateCedulaEcuador(numero);
    if (!valid) throw new BadRequestException({ message, field: CAMPO });
  } else if (tipoIdentificacion === 'PASAPORTE') {
    if (!/^[A-Z0-9]{6,20}$/.test(numero)) {
      throw new BadRequestException({ message: 'El pasaporte debe tener entre 6 y 20 caracteres alfanuméricos.', field: CAMPO });
    }
  } else {
    throw new BadRequestException({ message: 'Tipo de identificación no válido.', field: CAMPO });
  }
  return numero;
}

export async function validarIdentificacionDisponible(prisma: PrismaService, documento: IdentificacionEspecialistaDto) {
  const numero = normalizarIdentificacion(documento);
  // Compara también los documentos históricos que se guardaron con espacios o minúsculas.
  const [{ existe }] = await prisma.$queryRaw<{ existe: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM (
        SELECT "numeroIdentificacion" FROM "Especialista"
        UNION ALL SELECT "numeroIdentificacion" FROM "Administracion"
        UNION ALL SELECT "numeroIdentificacion" FROM "Usuario"
        UNION ALL SELECT "numeroIdentificacion" FROM "Paciente"
        UNION ALL SELECT "numeroIdentificacion" FROM "Pasante"
      ) AS documentos
      WHERE upper(btrim("numeroIdentificacion")) = ${numero}
    ) AS existe
  `;
  if (existe) throw new ConflictException({ message: DOCUMENTO_DUPLICADO, field: CAMPO });
  return numero;
}

export function manejarConflictoIdentificacion(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    const campos = error.meta?.target;
    if (Array.isArray(campos) && campos.includes(CAMPO)) {
      throw new ConflictException({ message: DOCUMENTO_DUPLICADO, field: CAMPO });
    }
  }
  throw error;
}
