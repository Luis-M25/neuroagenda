import { act, renderHook } from '@testing-library/react';
import { citasApi, pacientesApi } from '@/lib/api-client';
import { toast } from 'sonner';
import { INITIAL_WIZARD, ajustarCitasAlTotal, useAppointmentWizard } from './useAppointmentWizard';

jest.mock('@/lib/api-client', () => ({ citasApi: { crearProtocolo: jest.fn() }, pacientesApi: { update: jest.fn() } }));
jest.mock('sonner', () => ({ toast: { success: jest.fn(), warning: jest.fn(), error: jest.fn() } }));

const wizardBase = {
  ...INITIAL_WIZARD, pacienteId: 'paciente-de-prueba', tipo: 'UNICA', totalCitas: 1,
  especialistas: [{
    id: 'especialista-de-prueba', nombre: 'Profesional de prueba', especialidad: 'Neurología', sede: 'Central',
    consultorio: '1', tienePasantes: false, citasCount: 1, fechas: [{
      fecha: '2099-12-01', horaInicio: '10:00', horaFin: '11:00', duracionMinutos: 60, consultorio: '1',
    }],
  }],
};

describe('Total de citas del protocolo', () => {
  const fecha = (dia: string) => ({ fecha: dia, horaInicio: '09:00', horaFin: '10:00', duracionMinutos: 60, consultorio: '1' });
  const especialista = (id: string, citasCount: number) => ({
    ...wizardBase.especialistas[0], id, citasCount, fechas: Array.from({ length: citasCount }, (_, i) => fecha(`2099-12-0${i + 1}`)),
  });

  it('no cambia nada si lo asignado cabe en el total', () => {
    const lista = [especialista('a', 1), especialista('b', 2)];
    expect(ajustarCitasAlTotal(lista, 3)).toBe(lista);
  });

  it('quita el exceso empezando por el último especialista y recorta sus fechas', () => {
    const [a, b] = ajustarCitasAlTotal([especialista('a', 2), especialista('b', 2)], 3);
    expect([a.citasCount, a.fechas.length]).toEqual([2, 2]);
    expect([b.citasCount, b.fechas.length]).toEqual([1, 1]);
  });

  it('puede vaciar a los últimos especialistas cuando el total baja mucho', () => {
    const resultado = ajustarCitasAlTotal([especialista('a', 2), especialista('b', 2), especialista('c', 1)], 1);
    expect(resultado.map((e) => e.citasCount)).toEqual([1, 0, 0]);
  });
});

describe('Confirmación del protocolo en el asistente', () => {
  const crearProtocolo = jest.mocked(citasApi.crearProtocolo);

  beforeEach(() => jest.resetAllMocks());

  it('puede guardar sin correo ni WhatsApp', async () => {
    const { result } = renderHook(useAppointmentWizard);
    const cerrar = jest.fn();
    crearProtocolo.mockResolvedValue([{ id: 'cita-de-prueba' }] as Awaited<ReturnType<typeof citasApi.crearProtocolo>>);
    act(() => result.current.setWizard(wizardBase));

    await act(() => result.current.handleSaveAll(cerrar));
    expect(crearProtocolo).toHaveBeenCalledWith([expect.objectContaining({ notificarWhatsapp: false, correoConfirmacion: undefined })]);
    expect(cerrar).toHaveBeenCalledTimes(1);
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it('valida el correo y avisa si la cita quedó guardada sin confirmación', async () => {
    const { result } = renderHook(useAppointmentWizard);
    const cerrar = jest.fn();
    act(() => result.current.setWizard({ ...wizardBase, notificarCorreo: true, correoConfirmacion: 'incorrecto' }));
    await act(() => result.current.handleSaveAll(cerrar));
    expect(result.current.wizardErrors.correoConfirmacion).toBeTruthy();
    expect(crearProtocolo).not.toHaveBeenCalled();

    crearProtocolo.mockResolvedValue([
      { id: 'cita-de-prueba', confirmaciones: { email: 'NO_ENVIADA' } },
    ] as Awaited<ReturnType<typeof citasApi.crearProtocolo>>);
    act(() => result.current.setWizard({ ...wizardBase, notificarCorreo: true, correoConfirmacion: 'paciente@example.test' }));
    await act(() => result.current.handleSaveAll(cerrar));
    expect(crearProtocolo).toHaveBeenCalledWith([expect.objectContaining({ correoConfirmacion: 'paciente@example.test' })]);
    expect(toast.warning).toHaveBeenCalledWith('Se guardó 1 cita. 1 confirmación sin enviar.');
    expect(cerrar).toHaveBeenCalledTimes(1);
    expect(pacientesApi.update).not.toHaveBeenCalled();
  });

  it('no envía el correo si no se marcó «Notificar por correo»', async () => {
    const { result } = renderHook(useAppointmentWizard);
    crearProtocolo.mockResolvedValue([{ id: 'cita-de-prueba' }] as Awaited<ReturnType<typeof citasApi.crearProtocolo>>);
    act(() => result.current.setWizard({ ...wizardBase, notificarCorreo: false, correoConfirmacion: 'paciente@example.test' }));
    await act(() => result.current.handleSaveAll(jest.fn()));
    expect(crearProtocolo).toHaveBeenCalledWith([expect.objectContaining({ correoConfirmacion: undefined })]);
  });

  it('guarda el correo nuevo en el registro del paciente solo si se pidió', async () => {
    const { result } = renderHook(useAppointmentWizard);
    crearProtocolo.mockResolvedValue([{ id: 'cita-de-prueba' }] as Awaited<ReturnType<typeof citasApi.crearProtocolo>>);
    const conCorreo = { ...wizardBase, notificarCorreo: true, correoConfirmacion: 'nuevo@example.test' };
    act(() => result.current.setWizard({ ...conCorreo, guardarCorreoPaciente: true }));
    await act(() => result.current.handleSaveAll(jest.fn()));
    expect(pacientesApi.update).toHaveBeenCalledWith('paciente-de-prueba', { email: 'nuevo@example.test' });
  });

  it('avisa, sin deshacer las citas, si no se pudo guardar el correo del paciente', async () => {
    const { result } = renderHook(useAppointmentWizard);
    const cerrar = jest.fn();
    crearProtocolo.mockResolvedValue([{ id: 'cita-de-prueba' }] as Awaited<ReturnType<typeof citasApi.crearProtocolo>>);
    jest.mocked(pacientesApi.update).mockRejectedValue(new Error('sin conexión'));
    act(() => result.current.setWizard({ ...wizardBase, notificarCorreo: true, correoConfirmacion: 'nuevo@example.test', guardarCorreoPaciente: true }));
    await act(() => result.current.handleSaveAll(cerrar));
    expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining('no se pudo guardar el correo'));
    expect(cerrar).toHaveBeenCalledTimes(1);
  });

  it('envía el pasante seleccionado por su ID en las citas de su especialista', async () => {
    const { result } = renderHook(useAppointmentWizard);
    crearProtocolo.mockResolvedValue([{ id: 'cita-de-prueba' }] as Awaited<ReturnType<typeof citasApi.crearProtocolo>>);
    act(() => result.current.setWizard({
      ...wizardBase,
      especialistas: [{ ...wizardBase.especialistas[0], tienePasantes: true, pasanteId: 'pasante-de-prueba' }],
    }));

    await act(() => result.current.handleSaveAll(jest.fn()));

    expect(crearProtocolo).toHaveBeenCalledWith([expect.objectContaining({ atendidaPorId: 'pasante-de-prueba' })]);
  });

  it('muestra una confirmación en cola sin marcarla como enviada', async () => {
    const { result } = renderHook(useAppointmentWizard);
    crearProtocolo.mockResolvedValue([
      { id: 'cita-de-prueba', confirmaciones: { whatsapp: 'PENDIENTE' } },
    ] as Awaited<ReturnType<typeof citasApi.crearProtocolo>>);
    act(() => result.current.setWizard({ ...wizardBase, notificarWhatsapp: true }));
    await act(() => result.current.handleSaveAll(jest.fn()));
    expect(toast.success).toHaveBeenCalledWith('Se guardó 1 cita. 1 confirmación en cola.');
    expect(toast.warning).not.toHaveBeenCalled();
  });
});
