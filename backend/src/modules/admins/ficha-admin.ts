import type { PrismaService } from '../../common/prisma.service';
import { validarDocumentoAdmin } from './documento-admin';
import type { UpdateAdminDto } from './dto/create-admin.dto';

/** Qué escribir en la ficha al editar: cambios sobre la existente, o una nueva si la cuenta aún no la tiene. */
export async function datosDeFicha(
  prisma: PrismaService,
  usuarioId: string,
  dto: UpdateAdminDto,
  actual: { tipoIdentificacion: string; numeroIdentificacion: string } | null,
) {
  const { nombres, apellidos, tipoIdentificacion, numeroIdentificacion, telefono, direccion, fotoUrl } = dto;
  const tipo = tipoIdentificacion || actual?.tipoIdentificacion;
  const numero = numeroIdentificacion?.trim().toUpperCase() || actual?.numeroIdentificacion;
  // Solo se valida el documento que cambia: un registro antiguo no debe impedir corregir el teléfono.
  const cambiaDocumento = !!numero && (tipo !== actual?.tipoIdentificacion
    || numero !== actual?.numeroIdentificacion.trim().toUpperCase());
  const documento = cambiaDocumento
    ? { tipoIdentificacion: tipo!, numeroIdentificacion: await validarDocumentoAdmin(prisma, tipo!, numero, usuarioId) }
    : undefined;

  if (!actual) {
    // La cuenta principal se crea sin ficha; se completa la primera vez que se guarda.
    const nueva = nombres && apellidos && telefono && documento
      ? { ...documento, nombres, apellidos, telefono, direccion: direccion ?? '', fotoUrl }
      : undefined;
    return { nueva };
  }

  const cambios = {
    ...documento,
    // Las partes guardadas mandan al mostrar el nombre: se descartan para que no quede el anterior.
    ...(nombres && { nombres, primerNombre: null, segundoNombre: null }),
    ...(apellidos && { apellidos, primerApellido: null, segundoApellido: null }),
    ...(telefono && { telefono }),
    ...(direccion !== undefined && { direccion }),
    ...(fotoUrl !== undefined && { fotoUrl }),
  };
  return { cambios: Object.keys(cambios).length > 0 ? cambios : undefined };
}
