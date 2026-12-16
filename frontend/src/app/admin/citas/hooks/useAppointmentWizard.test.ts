import { act, renderHook } from '@testing-library/react';
import { citasApi } from '@/lib/api-client';
import { toast } from 'sonner';
import { INITIAL_WIZARD, useAppointmentWizard } from './useAppointmentWizard';

jest.mock('@/lib/api-client', () => ({ citasApi: { crearProtocolo: jest.fn() } }));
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
    act(() => result.current.setWizard({ ...wizardBase, correoConfirmacion: 'incorrecto' }));
    await act(() => result.current.handleSaveAll(cerrar));
    expect(result.current.wizardErrors.correoConfirmacion).toBeTruthy();
    expect(crearProtocolo).not.toHaveBeenCalled();

    crearProtocolo.mockResolvedValue([
      { id: 'cita-de-prueba', confirmaciones: { email: 'NO_ENVIADA' } },
    ] as Awaited<ReturnType<typeof citasApi.crearProtocolo>>);
    act(() => result.current.setWizard({ ...wizardBase, correoConfirmacion: 'paciente@example.test' }));
    await act(() => result.current.handleSaveAll(cerrar));
    expect(crearProtocolo).toHaveBeenCalledWith([expect.objectContaining({ correoConfirmacion: 'paciente@example.test' })]);
    expect(toast.warning).toHaveBeenCalledWith('Se guardó 1 cita. 1 confirmación sin enviar.');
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
