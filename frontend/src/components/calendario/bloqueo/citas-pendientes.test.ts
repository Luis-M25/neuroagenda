import { horariosApi } from '@/lib/api-client';
import { cargarSemana } from '../anulacion/turnos-semana';
import { afectacion } from './citas-pendientes';

jest.mock('@/lib/api-client', () => ({ horariosApi: { getDisponibles: jest.fn() } }));

it('delimita los especialistas y días afectados, también sin fecha de fin', () => {
  const intervalo = afectacion(['esp-1'], '2099-01-10', '2099-01-12');
  expect(intervalo('esp-1', '2099-01-12')).toBe(true);
  expect(intervalo('esp-1', '2099-01-13')).toBe(false);
  expect(intervalo('esp-2', '2099-01-11')).toBe(false);

  expect(afectacion(['esp-1'], '2099-01-10')('esp-1', '2100-01-01')).toBe(true);
  expect(afectacion(null, '2099-01-10', '2099-01-10')('cualquiera', '2099-01-10')).toBe(true);
});

it('al reagendar no ofrece horarios en los días que se van a bloquear', async () => {
  jest.mocked(horariosApi.getDisponibles).mockResolvedValue([
    { horaInicio: '10:00', horaFin: '11:00', duracionMinutos: 60, estado: 'DISPONIBLE' },
  ] as never);

  const semana = await cargarSemana('esp-1', [new Date(2099, 0, 12), new Date(2099, 0, 13)], '',
    afectacion(['esp-1'], '2099-01-12', '2099-01-12'));

  expect(semana['2099-01-12']).toEqual([]);
  expect(semana['2099-01-13']).toHaveLength(1);
  expect(horariosApi.getDisponibles).toHaveBeenCalledTimes(1);
});
