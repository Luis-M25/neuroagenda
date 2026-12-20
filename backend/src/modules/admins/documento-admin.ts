import { BadRequestException, ConflictException } from '@nestjs/common';
import { duplicadoEnCampo } from '../../common/errores-prisma';
import type { PrismaService } from '../../common/prisma.service';
import { validateCedulaEcuador } from '../../common/utils/cedula-ec.utils';

const CAMPO = 'numeroIdentificacion';
const DUPLICADO = 'El número de identificación ya está registrado';

function rechazar(message: string): never {
  throw new BadRequestException({ message, field: CAMPO });
}

/** Valida el formato y que ningún otro administrador use el documento. Devuelve el número normalizado. */
export async function validarDocumentoAdmin(prisma: PrismaService, tipo: string, numero: string, usuarioId?: string) {
  const limpio = numero.trim().toUpperCase();
  if (tipo === 'CEDULA') {
    const { valid, message } = validateCedulaEcuador(limpio);
    if (!valid) rechazar(message!);
  } else if (tipo === 'PASAPORTE') {
    if (!/^[A-Z0-9]{6,20}$/.test(limpio)) rechazar('El pasaporte debe tener entre 6 y 20 caracteres alfanuméricos.');
  } else {
    rechazar('El tipo de identificación debe ser CEDULA o PASAPORTE');
  }

  const repetido = await prisma.administracion.findFirst({
    where: {
      numeroIdentificacion: { equals: limpio, mode: 'insensitive' },
      ...(usuarioId && { usuarioId: { not: usuarioId } }),
    },
    select: { id: true },
  });
  if (repetido) throw new ConflictException({ message: DUPLICADO, field: CAMPO });
  return limpio;
}

/** Traduce el choque con la restricción única cuando dos guardados coinciden. */
export function conflictoDeDocumento(error: unknown): never {
  if (duplicadoEnCampo(error, CAMPO)) throw new ConflictException({ message: DUPLICADO, field: CAMPO });
  throw error;
}
