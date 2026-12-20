import { toast } from 'sonner';
import { citasApi } from '@/lib/api/citas.api';
import { aplicarReagendamiento } from './aplicar-reagendamiento';
import type { CitaConReagendamiento } from './ListaCitasReagendar';

jest.mock('sonner', () => ({ toast: { error: jest.fn(), warning: jest.fn(), success: jest.fn() } }));
jest.mock('@/lib/api/citas.api', () => ({ citasApi: { update: jest.fn(), updateEstado: jest.fn(), reagendar: jest.fn() } }));

it('informa solo los cambios confirmados y conserva el fallo para reintentarlo', async () => {
  const cita = {
    id: 'cita-reagendada', fecha: '2099-01-12', paciente: 'Ficticio', horaInicio: '08:00', horaFin: '09:00',
    especialista: 'Profesional', especialistaId: 'esp', especialidad: 'Optometría', estado: 'PENDIENTE',
  };
  const cambios: CitaConReagendamiento[] = [
    { cita, estadoReagendamiento: 'reagendada', nuevaFecha: '2099-01-15', nuevaHoraInicio: '09:00', nuevaHoraFin: '10:00' },
    { cita: { ...cita, id: 'cita-fallida' }, estadoReagendamiento: 'cancelada' },
  ];
  jest.mocked(citasApi.updateEstado).mockRejectedValueOnce(new Error('Sin permiso'));
  expect(await aplicarReagendamiento(cambios)).toEqual({
    aplicadas: new Set(['cita-reagendada']), completo: false,
  });
  expect(toast.success).not.toHaveBeenCalled();
  expect(toast.warning).toHaveBeenCalledWith('1 reagendadas, 0 canceladas. 1 sin aplicar. Sin permiso');
});

it('al suspender o bloquear no cancela citas sin motivo', async () => {
  jest.mocked(citasApi.updateEstado).mockClear();
  const cita = {
    id: 'cita', fecha: '2099-01-12', paciente: 'Ficticio', horaInicio: '08:00', horaFin: '09:00',
    especialista: 'Profesional', especialistaId: 'esp', especialidad: 'Pruebas', estado: 'PENDIENTE',
  };

  expect(await aplicarReagendamiento([{ cita, estadoReagendamiento: 'cancelada' }], ' ')).toEqual({ aplicadas: new Set(), completo: false });
  expect(citasApi.updateEstado).not.toHaveBeenCalled();

  await aplicarReagendamiento([{ cita, estadoReagendamiento: 'cancelada' }], 'Congreso');
  expect(citasApi.updateEstado).toHaveBeenCalledWith('cita', expect.objectContaining({ motivoCancelacion: 'Congreso' }));
});

it('al suspender o bloquear reagenda como cita nueva, con el especialista elegido y sin cancelar borradores', async () => {
  jest.mocked(citasApi.updateEstado).mockClear();
  jest.mocked(citasApi.update).mockClear();
  const cita = {
    id: 'en-atencion', fecha: '2099-01-12', paciente: 'Ficticio', horaInicio: '08:00', horaFin: '09:00',
    especialista: 'Otra persona', especialistaId: 'esp-2', especialidad: 'Pruebas', estado: 'EN_ATENCION',
  };

  const resultado = await aplicarReagendamiento([
    { cita, estadoReagendamiento: 'reagendada', nuevaFecha: '2099-01-15', nuevaHoraInicio: '09:00', nuevaHoraFin: '10:00' },
    { cita: { ...cita, id: 'borrador', consultaEnBorrador: true }, estadoReagendamiento: 'cancelada' },
  ], 'Congreso');

  expect(citasApi.reagendar).toHaveBeenCalledWith('en-atencion', expect.objectContaining({ especialistaId: 'esp-2', porBloqueo: true }));
  expect(citasApi.update).not.toHaveBeenCalled();
  expect(citasApi.updateEstado).not.toHaveBeenCalled();
  expect(resultado).toEqual({ aplicadas: new Set(['en-atencion']), completo: false });
});
