import { CitaReagendarService } from '../citas/services/application/cita-reagendar.service';
import { entornoAgenda } from '../../../test/agenda-harness';

jest.setTimeout(60000);

describe('Reagendar, feriados y cuentas con citas por atender (integración — TEST_DATABASE_URL)', () => {
  const agenda = entornoAgenda();
  const { actor, dia, pedir, crearEspecialista, crearCita, estadoDe, especialidad } = agenda;
  beforeAll(agenda.iniciar);
  afterAll(agenda.cerrar);

  const reagendar = (citaId: string, fecha: string, extra: object = {}) =>
    agenda.app.get(CitaReagendarService).reagendar(citaId, { fecha, horaInicio: '10:00', horaFin: '11:00', porBloqueo: true, ...extra }, actor.sub);

  async function conHorario(fecha: string) {
    const esp = await crearEspecialista();
    await agenda.prisma.horarioEspecialista.create({
      data: { especialistaId: esp.id, diaSemana: new Date(`${fecha}T00:00:00Z`).getUTCDay(), horaInicio: '08:00', horaFin: '18:00', duracionMinutos: 60 },
    });
    return esp;
  }

  async function conConsulta(estado: string, fechaNueva: string, contenido: object = {}) {
    const esp = await conHorario(fechaNueva);
    const cita = await crearCita(esp.id, dia(2), estado);
    const consulta = await agenda.prisma.consultaHCE.create({
      data: { citaId: cita.id, pacienteId: cita.pacienteId, especialistaId: esp.id, numeroConsulta: 1, ...contenido },
    });
    await agenda.prisma.signoVital.create({ data: { pacienteId: cita.pacienteId, consultaId: consulta.id, peso: 60 } });
    return { esp, cita, consulta };
  }

  const consultaPorId = (id: string) => agenda.prisma.consultaHCE.findUniqueOrThrow({ where: { id }, include: { signosVitales: true } });

  it('reagenda una cita en atención llevando consigo la consulta en borrador y los signos', async () => {
    const { cita, consulta } = await conConsulta('EN_ATENCION', dia(3), { motivoConsulta: 'Cefalea ficticia' });

    await expect(agenda.app.get(CitaReagendarService).reagendar(cita.id, { fecha: dia(3), horaInicio: '10:00', horaFin: '11:00' }, actor.sub))
      .rejects.toThrow('No se puede reagendar esta cita');
    const { nuevaCita } = await reagendar(cita.id, dia(3));

    expect(await estadoDe(cita.id)).toBe('REAGENDADA');
    expect(nuevaCita.estado).toBe('PENDIENTE');
    const trasladada = await consultaPorId(consulta.id);
    expect(trasladada).toMatchObject({ citaId: nuevaCita.id, especialistaId: cita.especialistaId, motivoConsulta: 'Cefalea ficticia', firmada: false });
    expect(trasladada.signosVitales).toHaveLength(1);
  });

  it('un borrador no cambia de especialista ni se cancela al bloquear', async () => {
    const { esp, cita, consulta } = await conConsulta('EN_ATENCION', dia(4), { enfermedadActual: 'Relato ficticio' });
    const otro = await conHorario(dia(4));

    await expect(reagendar(cita.id, dia(4), { especialistaId: otro.id })).rejects.toThrow('consulta en borrador');
    const rechazo = await pedir('PATCH', `/especialistas/${esp.usuarioId}/estado`, { estado: 'DESHABILITADO', cancelarCitas: true, motivo: 'Baja' });

    expect(rechazo.status).toBe(400);
    expect(rechazo.body.message).toContain('consulta en borrador');
    expect(await estadoDe(cita.id)).toBe('EN_ATENCION');
    expect((await consultaPorId(consulta.id)).citaId).toBe(cita.id);
    const lista = await pedir('PATCH', `/especialistas/${esp.usuarioId}/estado`, { estado: 'DESHABILITADO' });
    expect(lista.body.citas).toEqual([expect.objectContaining({ id: cita.id, consultaEnBorrador: true })]);
    expect(JSON.stringify(lista.body)).not.toContain('Relato ficticio');
  });

  it('en espera y solo con triaje, la cita puede pasar a otro especialista de la misma especialidad', async () => {
    const { cita, consulta } = await conConsulta('EN_ESPERA', dia(5));
    const otro = await conHorario(dia(5));
    const ajeno = await conHorario(dia(5));
    await agenda.prisma.sede.findFirst({ where: { nombre: especialidad } });
    await agenda.prisma.especialidad.upsert({ where: { nombre: `${especialidad} ajena` }, create: { nombre: `${especialidad} ajena` }, update: {} });
    await agenda.prisma.especialista.update({ where: { id: ajeno.id }, data: { especialidad: `${especialidad} ajena` } });

    await expect(reagendar(cita.id, dia(5), { especialistaId: ajeno.id })).rejects.toThrow('misma especialidad');
    const { nuevaCita } = await reagendar(cita.id, dia(5), { especialistaId: otro.id });

    expect(nuevaCita.especialistaId).toBe(otro.id);
    expect(await consultaPorId(consulta.id)).toMatchObject({ citaId: nuevaCita.id, especialistaId: otro.id });
  });

  it('un feriado no se crea, mueve ni reactiva sobre citas, salvo cancelándolas con motivo', async () => {
    const esp = await crearEspecialista();
    const cita = await crearCita(esp.id, dia(26));
    const feriado = { fecha: dia(26), nombre: 'Feriado ficticio' };

    const rechazo = await pedir('POST', '/feriados', feriado);
    expect(rechazo.body).toMatchObject({ statusCode: 400, codigo: 'CITAS_PENDIENTES' });
    const libre = await pedir('POST', '/feriados', { ...feriado, fecha: dia(27) });
    expect(libre.status).toBe(201);
    expect((await pedir('PATCH', `/feriados/${libre.body.id}`, { fecha: dia(26) })).body.codigo).toBe('CITAS_PENDIENTES');
    await pedir('PATCH', `/feriados/${libre.body.id}`, { activo: false });
    await crearCita(esp.id, dia(27));
    expect((await pedir('PATCH', `/feriados/${libre.body.id}`, { activo: true })).body.codigo).toBe('CITAS_PENDIENTES');

    expect((await pedir('POST', '/feriados', { ...feriado, cancelarCitas: true })).status).toBe(400);
    expect((await pedir('POST', '/feriados', { ...feriado, cancelarCitas: true, motivo: 'Decreto' })).status).toBe(201);
    expect(await estadoDe(cita.id)).toBe('CANCELADA');
  });

  it('no desactiva la cuenta de un especialista con citas, salvo cancelándolas con motivo', async () => {
    const esp = await crearEspecialista();
    const cita = await crearCita(esp.id, dia(28), 'CONFIRMADA');
    const ruta = `/usuarios/${esp.usuarioId}/disable`;
    const activo = async () => (await agenda.prisma.usuario.findUniqueOrThrow({ where: { id: esp.usuarioId } })).activo;

    expect((await pedir('PATCH', ruta, { disable: true })).body.codigo).toBe('CITAS_PENDIENTES');
    expect(await activo()).toBe(true);
    expect((await pedir('PATCH', ruta, { disable: true, cancelarCitas: true })).status).toBe(400);
    expect((await pedir('PATCH', ruta, { disable: true, cancelarCitas: true, motivo: 'Baja' })).status).toBe(200);

    expect(await activo()).toBe(false);
    expect(await estadoDe(cita.id)).toBe('CANCELADA');
  });
});
