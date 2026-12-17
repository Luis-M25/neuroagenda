import { entornoAgenda } from '../../../test/agenda-harness';

jest.setTimeout(60000);

describe('Suspensiones y bloqueos con citas por atender (integración — TEST_DATABASE_URL)', () => {
  const agenda = entornoAgenda();
  const { actor, dia, pedir, crearEspecialista, crearCita, estadoDe, especialistaDe, bloqueo, crearBloqueo } = agenda;
  beforeAll(agenda.iniciar);
  afterAll(agenda.cerrar);

  it('lista los bloqueos grupales creados, permite eliminarlos y ya no admite forzar', async () => {
    const esp = await crearEspecialista();
    const creado = await crearBloqueo(bloqueo([esp.id]));
    expect(creado.status).toBe(201);

    const lista = await pedir('GET', '/especialistas/bloqueo-grupal');
    expect(lista.status).toBe(200);
    expect(lista.body).toEqual(expect.arrayContaining([expect.objectContaining({
      id: creado.body.id,
      especialistas: [expect.objectContaining({ especialista: expect.objectContaining({ id: esp.id }) })],
    })]));

    expect((await pedir('DELETE', `/especialistas/bloqueo-grupal/${creado.body.id}`)).status).toBe(200);
    const despues = await pedir('GET', '/especialistas/bloqueo-grupal');
    expect(despues.body.map((b: any) => b.id)).not.toContain(creado.body.id);
    expect((await crearBloqueo(bloqueo([esp.id], { forzar: true }))).status).toBe(400);
  });

  it('rechaza el bloqueo con citas, lo aplica cancelándolas con motivo y revisa el futuro si no tiene fin', async () => {
    const esp = await crearEspecialista();
    const cita = await crearCita(esp.id, dia(20), 'EN_ESPERA');
    const atendida = await crearCita(esp.id, dia(21), 'ATENDIDA');
    const indefinido = bloqueo([esp.id], { fechaFin: undefined });

    const rechazo = await crearBloqueo(indefinido);
    expect(rechazo.status).toBe(400);
    expect(rechazo.body.codigo).toBe('CITAS_PENDIENTES');
    expect(rechazo.body.citas).toEqual([expect.objectContaining({ id: cita.id, especialistaId: esp.id })]);
    expect((await crearBloqueo({ ...indefinido, cancelarCitas: true })).status).toBe(400);
    expect(await estadoDe(cita.id)).toBe('EN_ESPERA');

    expect((await crearBloqueo({ ...indefinido, cancelarCitas: true, descripcion: 'Capacitación' })).status).toBe(201);
    expect(await estadoDe(cita.id)).toBe('CANCELADA');
    expect(await estadoDe(atendida.id)).toBe('ATENDIDA');
  });

  it('al editar un bloqueo no permite alcanzar fechas ni especialistas con citas', async () => {
    const libre = await crearEspecialista();
    const ocupado = await crearEspecialista();
    const cita = await crearCita(ocupado.id, dia(12));
    const original = bloqueo([libre.id]);
    const creado = await crearBloqueo(original);

    const ampliado = { ...original, especialistaIds: [libre.id, ocupado.id], fechaFin: dia(12) };
    const rechazo = await pedir('PUT', `/especialistas/bloqueo-grupal/${creado.body.id}`, ampliado);
    expect(rechazo.status).toBe(400);
    expect(rechazo.body.codigo).toBe('CITAS_PENDIENTES');
    const sinCambios = await agenda.prisma.bloqueoGrupalEspecialista.findMany({ where: { bloqueoGrupalId: creado.body.id } });
    expect(sinCambios.map((e) => e.especialistaId)).toEqual([libre.id]);

    const aplicado = await pedir('PUT', `/especialistas/bloqueo-grupal/${creado.body.id}`, {
      ...ampliado, cancelarCitas: true, descripcion: 'Congreso',
    });
    expect(aplicado.status).toBe(200);
    expect(aplicado.body.especialistas).toHaveLength(2);
    expect(await estadoDe(cita.id)).toBe('CANCELADA');
  });

  it('no suspende ni deshabilita con citas en las fechas afectadas', async () => {
    const esp = await crearEspecialista();
    const cita = await crearCita(esp.id, dia(15));
    const ruta = `/especialistas/${esp.usuarioId}/estado`;
    const suspension = { estado: 'SUSPENDIDO_TEMPORAL', fechaInicioSuspension: dia(14) };

    for (const cuerpo of [suspension, { ...suspension, fechaFinSuspension: dia(15) }, { estado: 'DESHABILITADO' }]) {
      const rechazo = await pedir('PATCH', ruta, cuerpo);
      expect(rechazo.status).toBe(400);
      expect(rechazo.body.codigo).toBe('CITAS_PENDIENTES');
    }
    expect((await especialistaDe(esp.id)).estado).toBe('HABILITADO');

    // Fuera del intervalo no hay nada que resolver.
    expect((await pedir('PATCH', ruta, { ...suspension, fechaFinSuspension: dia(14) })).status).toBe(200);
    expect((await pedir('PATCH', ruta, { estado: 'HABILITADO' })).status).toBe(200);

    const aplicada = await pedir('PATCH', ruta, { ...suspension, cancelarCitas: true, motivo: 'Licencia' });
    expect(aplicada.status).toBe(200);
    expect(aplicada.body.especialista.estado).toBe('SUSPENDIDO_TEMPORAL');
    expect(await estadoDe(cita.id)).toBe('CANCELADA');
  });

  it('suspende a varios especialistas a la vez o a ninguno', async () => {
    const uno = await crearEspecialista();
    const dos = await crearEspecialista();
    await crearCita(dos.id, dia(16));
    const cuerpo = { ids: [uno.usuarioId, dos.usuarioId], estado: 'SUSPENDIDO_TEMPORAL', fechaInicioSuspension: dia(16) };

    expect((await pedir('PATCH', '/especialistas/estado', cuerpo)).body.codigo).toBe('CITAS_PENDIENTES');
    expect((await especialistaDe(uno.id)).estado).toBe('HABILITADO');

    expect((await pedir('PATCH', '/especialistas/estado', { ...cuerpo, cancelarCitas: true, motivo: 'Congreso' })).status).toBe(200);
    expect((await especialistaDe(uno.id)).estado).toBe('SUSPENDIDO_TEMPORAL');
    expect((await especialistaDe(dos.id)).estado).toBe('SUSPENDIDO_TEMPORAL');
    expect((await pedir('PATCH', '/especialistas/estado', { ids: cuerpo.ids, estado: 'HABILITADO' })).status).toBe(200);
  });

  it('exige el permiso de cancelar citas para cancelarlas al suspender o bloquear', async () => {
    const esp = await crearEspecialista();
    Object.assign(actor, { rol: 'ADMISION', permisos: ['deshabilitar_especialista', 'bloqueo_grupal_especialistas'] });
    try {
      const cuerpo = { estado: 'DESHABILITADO', cancelarCitas: true, motivo: 'Baja' };
      expect((await pedir('PATCH', `/especialistas/${esp.usuarioId}/estado`, cuerpo)).status).toBe(403);
      expect((await crearBloqueo(bloqueo([esp.id], { cancelarCitas: true, descripcion: 'Baja' }))).status).toBe(403);
    } finally {
      Object.assign(actor, { rol: 'ADMIN', permisos: [] });
    }
  });

  it('el día bloqueado desde el calendario no se crea ni se reactiva con citas', async () => {
    const esp = await crearEspecialista();
    const cita = await crearCita(esp.id, dia(25));
    const cuerpo = { fecha: dia(25), motivo: 'Mantenimiento' };

    const conCitas = await pedir('POST', '/calendario/bloquear-dia', cuerpo);
    expect(conCitas.body.requiereAccion).toBe(true);
    expect(conCitas.body.citasAfectadas).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: cita.id, especialistaId: esp.id, fecha: dia(25) }),
    ]));

    await agenda.prisma.cita.update({ where: { id: cita.id }, data: { estado: 'CANCELADA' } });
    const bloqueado = await pedir('POST', '/calendario/bloquear-dia', cuerpo);
    expect(bloqueado.status).toBe(201);
    expect((await pedir('DELETE', `/calendario/bloquear-dia/${bloqueado.body.id}`)).status).toBe(200);
    await crearCita(esp.id, dia(25), 'CONFIRMADA');

    const reactivado = await pedir('PATCH', `/calendario/bloquear-dia/${bloqueado.body.id}`, { activo: true });
    expect(reactivado.status).toBe(400);
    expect(reactivado.body.codigo).toBe('CITAS_PENDIENTES');
  });
});
