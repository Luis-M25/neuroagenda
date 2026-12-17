import type { Prisma } from '../../generated/prisma/client';
import { prepararRegistro } from '../auditoria/contexto-auditoria';

export type EntidadTrazableHce = 'Alergia' | 'Antecedente' | 'ExamenComplementario';

export function registrarCambioHce(
  tx: Pick<Prisma.TransactionClient, 'auditoria'>,
  entidad: EntidadTrazableHce,
  registro: { id: string; pacienteId: string },
  usuarioId: string | undefined,
  cambio: 'REGISTRAR' | 'ACTUALIZAR' | 'ELIMINAR' = 'REGISTRAR',
) {
  return tx.auditoria.create({
    data: prepararRegistro({
      usuarioId, entidad, entidadId: registro.id,
      accion: `${cambio}_${entidad === 'ExamenComplementario' ? 'EXAMEN' : entidad.toUpperCase()}`,
      detalle: JSON.stringify({ pacienteId: registro.pacienteId }),
    }),
  });
}
