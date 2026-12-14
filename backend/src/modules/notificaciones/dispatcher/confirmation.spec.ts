import { EmailChannel } from '../channels/email.channel';
import { WhatsAppChannel } from '../channels/whatsapp.channel';
import type { MailService } from '../mail/mail.service';
import type { WhatsappService } from '../whatsapp/whatsapp.service';
import { NotificationDispatcher } from './notification-dispatcher.service';
import { telefonoWhatsapp } from '../../../common/utils/telefono.utils';

const datos = {
  paciente: 'Paciente ficticio', especialista: 'Profesional de prueba', especialidad: 'Neurología',
  fecha: '2099-10-05', hora: '09:00', lugar: 'Consultorio de prueba',
};

describe('Confirmación de citas', () => {
  const sendMail = jest.fn();
  const enviarConfirmacionCita = jest.fn();
  const dispatcher = new NotificationDispatcher();
  dispatcher.registerChannel(new EmailChannel({ sendMail } as unknown as MailService));
  dispatcher.registerChannel(new WhatsAppChannel({ enviarConfirmacionCita } as unknown as WhatsappService));

  beforeEach(() => jest.resetAllMocks());

  it('envía solo al canal solicitado y al contacto de ese canal', async () => {
    sendMail.mockResolvedValue({ accepted: ['paciente@example.test'] });
    await expect(dispatcher.enviarConfirmacion('email', 'paciente@example.test', datos))
      .resolves.toEqual({ estado: 'ACEPTADA' });
    expect(enviarConfirmacionCita).not.toHaveBeenCalled();
    expect(sendMail).toHaveBeenCalledWith(
      'paciente@example.test', 'Confirmación de cita', expect.stringContaining(datos.especialista),
      { formato: 'text', reintentos: 0 },
    );
  });

  it('distingue simulaciones, fallos del proveedor y un teléfono ausente', async () => {
    enviarConfirmacionCita.mockResolvedValue({ simulated: true });
    sendMail.mockRejectedValue(new Error('Sin SMTP'));
    await expect(dispatcher.enviarConfirmacion('whatsapp', '+593999999999', datos))
      .resolves.toEqual({ estado: 'SIMULADA' });
    await expect(dispatcher.enviarConfirmacion('email', 'paciente@example.test', datos))
      .resolves.toEqual({ estado: 'NO_ENVIADA' });
    await expect(dispatcher.enviarConfirmacion('whatsapp', null, datos))
      .resolves.toEqual({ estado: 'SIN_CONTACTO' });
    expect(enviarConfirmacionCita).toHaveBeenCalledTimes(1);
  });

  it('conserva la identificación de Meta para conciliar la entrega', async () => {
    enviarConfirmacionCita.mockResolvedValue({ messages: [{ id: 'wamid.ficticio' }] });
    await expect(dispatcher.enviarConfirmacion('whatsapp', '+593999999999', datos, 'referencia-de-prueba'))
      .resolves.toEqual({ estado: 'ACEPTADA', proveedorId: 'wamid.ficticio' });
    expect(enviarConfirmacionCita).toHaveBeenCalledWith('+593999999999', datos, 'referencia-de-prueba');
  });

  it.each([
    ['(099) 999-9999', '+593999999999'], ['00593 4 239 9699', '+59342399699'],
    ['+1 415 555 0100', '+14155550100'], ['0999999999 / 0999999998', null],
    ['+5930999999999', null], ['', null],
  ])('normaliza %s sin adivinar un contacto ambiguo', (entrada, esperado) => {
    expect(telefonoWhatsapp(entrada)).toBe(esperado);
  });
});
