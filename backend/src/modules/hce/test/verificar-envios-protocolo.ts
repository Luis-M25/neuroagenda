import type { PrismaService } from '../../../common/prisma.service';
import { ConfirmacionesCitaService } from '../../notificaciones/confirmaciones/confirmaciones-cita.service';
import type { NotificationDispatcher } from '../../notificaciones/dispatcher/notification-dispatcher.service';
import { WhatsappEstadosService } from '../../notificaciones/whatsapp/whatsapp-estados.service';

export async function verificarEnviosProtocolo(prisma: PrismaService, ids: string[]) {
  const jobs = () => prisma.confirmacionCita.findMany({
    where: { citaId: { in: ids } }, orderBy: [{ citaId: 'asc' }, { canal: 'asc' }],
  });
  expect((await jobs()).map(({ estado }) => estado)).toEqual(Array(4).fill('PENDIENTE'));
  const enviarConfirmacion = jest.fn(async (canal: string, _contacto: string, _datos: unknown, referencia?: string) => {
    if (canal === 'whatsapp') {
      return referencia?.endsWith(':1') ? { estado: 'NO_ENVIADA' } : { estado: 'ACEPTADA', proveedorId: `wamid.${referencia}` };
    }
    return { estado: 'ACEPTADA' };
  });
  const dispatcher = { enviarConfirmacion } as unknown as NotificationDispatcher;
  const ahora = new Date(Date.now() + 1000);
  const workers = () => new ConfirmacionesCitaService(prisma, dispatcher);
  await Promise.all([workers().procesarPendientes(ahora), workers().procesarPendientes(ahora)]);
  expect(enviarConfirmacion).toHaveBeenCalledTimes(4);
  expect(enviarConfirmacion).toHaveBeenCalledWith('email', 'paciente@example.test',
    expect.objectContaining({ fecha: '2099-11-12' }), undefined);

  const despues = await jobs();
  expect(despues.filter(({ canal }) => canal === 'EMAIL')).toEqual(Array(2).fill(expect.objectContaining({
    estado: 'ACEPTADA', correoTemporal: null, intentos: 1,
  })));
  expect(despues.filter(({ canal }) => canal === 'WHATSAPP')).toEqual(Array(2).fill(expect.objectContaining({
    estado: 'PENDIENTE', intentos: 1,
  })));
  const primero = despues.find(({ canal }) => canal === 'WHATSAPP')!;
  // Simula que un proceso desapareció antes de poder completar el envío.
  await prisma.confirmacionCita.update({ where: { id: primero.id }, data: { estado: 'ENVIANDO' } });
  await workers().procesarPendientes(new Date(ahora.getTime() + 2 * 60_000));
  expect(enviarConfirmacion).toHaveBeenCalledTimes(6);
  const whatsapp = (await jobs()).filter(({ canal }) => canal === 'WHATSAPP');
  expect(whatsapp).toEqual(Array(2).fill(expect.objectContaining({
    estado: 'ACEPTADA', proveedorId: expect.stringMatching(/^wamid\./), intentos: 2,
  })));
  const recepcion = new WhatsappEstadosService(prisma);
  const mensaje = (status: string) => ({
    entry: [{ changes: [{ value: { statuses: [{ id: whatsapp[0].proveedorId, status, timestamp: '1800000000' }] } }] }],
  });
  await recepcion.registrar(mensaje('delivered'));
  await recepcion.registrar(mensaje('failed'));
  expect(await prisma.confirmacionCita.findUnique({ where: { id: whatsapp[0].id } })).toMatchObject({
    estado: 'ENTREGADA', entregadaEn: new Date('2027-01-15T08:00:00Z'),
  });
  expect(await prisma.cita.count({ where: { id: { in: ids }, whatsappEnviado: true } })).toBe(2);
}
