import { MailService } from './mail.service';

const MALICIOSO = '<img src=x onerror=alert(1)>';

function crearServicio() {
  const config = { notifications: { email: { maxRetries: 0, retryIntervalMs: 0 }, reminder: { minutesBefore: 5 } } };
  const servicio = new MailService(config as never);
  const transporte = { sendMail: jest.fn().mockResolvedValue({ accepted: ['destino@example.com'] }) };
  (servicio as unknown as { transporter: typeof transporte }).transporter = transporte;
  return { servicio, transporte };
}

const htmlEnviado = (transporte: { sendMail: jest.Mock }) => transporte.sendMail.mock.calls[0][0].html as string;

describe('MailService', () => {
  it('escapa los datos del paciente en el aviso de cita próxima', async () => {
    const { servicio, transporte } = crearServicio();

    await servicio.notificarEspecialista5min({ to: 'esp@example.com', pacienteNombre: MALICIOSO, hora: '09:00', lugar: 'Consultorio <2>' });

    const contenido = htmlEnviado(transporte);
    expect(contenido).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(contenido).toContain('Consultorio &lt;2&gt;');
    expect(contenido).not.toContain('<img');
    expect(contenido).toContain('<strong>09:00</strong>');
  });

  it('escapa la alerta de inasistencia y codifica el identificador del enlace', async () => {
    const { servicio, transporte } = crearServicio();

    await servicio.notificarAdminInasistencia({
      to: 'admin@example.com', paciente: MALICIOSO, especialidad: 'Neurología & Psiquiatría',
      contador: 3, severidad: 'ALTA', pacienteId: 'p1"><script>x</script>',
    });

    const contenido = htmlEnviado(transporte);
    expect(contenido).not.toMatch(/<img|<script/);
    expect(contenido).toContain('Neurología &amp; Psiquiatría');
    expect(contenido).toContain('/admin/pacientes/p1%22%3E%3Cscript%3Ex%3C%2Fscript%3E"');
    expect(contenido).toContain('<strong>3</strong>');
  });
});
