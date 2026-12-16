import type { EstadoConfirmacionCita, Prisma } from '../../../generated/prisma/client';
import { telefonoWhatsapp } from '../../../common/utils/telefono.utils';

export async function encolarConfirmaciones(
  tx: Prisma.TransactionClient, citasIds: string[], contacto: { notificarWhatsapp?: boolean; correoConfirmacion?: string },
  telefono?: string | null,
) {
  const confirmaciones: { whatsapp?: EstadoConfirmacionCita; email?: EstadoConfirmacionCita } = {};
  const filas: Prisma.ConfirmacionCitaCreateManyInput[] = [];
  if (contacto.notificarWhatsapp) {
    const estado: EstadoConfirmacionCita = telefonoWhatsapp(telefono) ? 'PENDIENTE' : 'SIN_CONTACTO';
    confirmaciones.whatsapp = estado;
    filas.push(...citasIds.map((citaId) => ({ citaId, canal: 'WHATSAPP' as const, estado })));
  }
  if (contacto.correoConfirmacion) {
    confirmaciones.email = 'PENDIENTE';
    filas.push(...citasIds.map((citaId) => ({
      citaId, canal: 'EMAIL' as const, correoTemporal: contacto.correoConfirmacion,
    })));
  }
  if (!filas.length) return;
  await tx.confirmacionCita.createMany({ data: filas });
  return confirmaciones;
}
