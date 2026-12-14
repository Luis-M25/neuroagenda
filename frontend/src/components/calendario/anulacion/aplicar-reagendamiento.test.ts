import { toast } from 'sonner';
import { citasApi } from '@/lib/api/citas.api';
import { aplicarReagendamiento } from './aplicar-reagendamiento';
import type { CitaConReagendamiento } from './ListaCitasReagendar';

jest.mock('sonner', () => ({ toast: { error: jest.fn(), warning: jest.fn(), success: jest.fn() } }));
jest.mock('@/lib/api/citas.api', () => ({ citasApi: { update: jest.fn(), updateEstado: jest.fn() } }));

it('informa solo los cambios confirmados y conserva el fallo para reintentarlo', async () => {
  const cita = {
    id: 'cita-reagendada', paciente: 'Ficticio', horaInicio: '08:00', horaFin: '09:00',
    especialista: 'Profesional', especialistaId: 'esp', especialidad: 'Optometría', estado: 'PENDIENTE',
  };
  const cambios: CitaConReagendamiento[] = [
    { cita, estadoReagendamiento: 'reagendada', nuevaFecha: '2099-01-15', nuevaHoraInicio: '09:00', nuevaHoraFin: '10:00' },
    { cita: { ...cita, id: 'cita-fallida' }, estadoReagendamiento: 'cancelada' },
  ];
  jest.mocked(citasApi.updateEstado).mockRejectedValueOnce(new Error('Sin permiso'));
  expect(await aplicarReagendamiento(cambios, '2099-01-12')).toEqual({
    aplicadas: new Set(['cita-reagendada']), completo: false,
  });
  expect(toast.success).not.toHaveBeenCalled();
  expect(toast.warning).toHaveBeenCalledWith('1 reagendadas, 0 canceladas. 1 sin aplicar. Sin permiso');
});
