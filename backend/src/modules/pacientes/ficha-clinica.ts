/** Lo clínico que se escribe en la ficha del paciente: antecedentes y alergias. */
import type { Prisma } from '../../generated/prisma/client';
import { datosAlergia } from '../hce/registros-clinicos';
import { registrarCambioHce } from '../hce/trazabilidad-registro-hce';

const ALERGIA_CAT = 'ALERGIA';
const ENFPREV_CAT = 'ENFERMEDAD_PREVIA';
const normalizar = (texto: string) => texto.trim().toLowerCase();

export async function sincronizarFichaClinica(
  tx: Prisma.TransactionClient,
  pacienteId: string,
  ficha: { alergias?: string[]; enfermedadesPreexistentes?: string[]; alergiasNuevas?: { nombre: string; descripcion?: string }[] },
  usuarioId: string,
) {
  // No se eliminan registros clínicos previos: los que dejan de estar vigentes
  // se desactivan y los nuevos se agregan como filas independientes.
  for (const { valores, categoria, tipo } of [
    { valores: ficha.alergias, categoria: ALERGIA_CAT, tipo: 'ALERGIA' },
    { valores: ficha.enfermedadesPreexistentes, categoria: ENFPREV_CAT, tipo: 'ENFERMEDAD' },
  ]) {
    if (valores === undefined) continue;
    const existentes = await tx.antecedente.findMany({
      where: { pacienteId, categoria, activo: true },
    });
    for (const descripcion of valores) {
      if (!existentes.some((e) => normalizar(e.descripcion) === normalizar(descripcion))) {
        const registro = await tx.antecedente.create({
          data: { pacienteId, tipo, descripcion, categoria, ambito: 'PERSONAL', activo: true, registradoPorId: usuarioId },
        });
        await registrarCambioHce(tx, 'Antecedente', registro, usuarioId);
      }
    }
    for (const anterior of existentes) {
      if (!valores.some((valor) => normalizar(valor) === normalizar(anterior.descripcion))) {
        const registro = await tx.antecedente.update({ where: { id: anterior.id }, data: { activo: false } });
        await registrarCambioHce(tx, 'Antecedente', registro, usuarioId, 'ACTUALIZAR');
      }
    }
  }
  for (const nueva of ficha.alergiasNuevas ?? []) {
    const datos = datosAlergia(nueva);
    const repetida = await tx.alergia.findFirst({
      where: { pacienteId, activa: true, nombre: datos.nombre, descripcion: datos.descripcion }, select: { id: true },
    });
    if (repetida) continue;
    const alergia = await tx.alergia.create({ data: { pacienteId, ...datos } });
    await registrarCambioHce(tx, 'Alergia', alergia, usuarioId);
  }
}
