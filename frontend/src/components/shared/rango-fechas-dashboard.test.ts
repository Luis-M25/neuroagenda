import { esRangoValido, rangoDeLaSemana, rangoDelDia, rangoDelMes } from './rango-fechas-dashboard';

it('calcula la semana como un rango de 7 días hasta la fecha indicada', () => {
  expect(rangoDeLaSemana('2026-01-14')).toEqual({ fechaInicio: '2026-01-08', fechaFin: '2026-01-14' });
  expect(rangoDeLaSemana('2026-01-18')).toEqual({ fechaInicio: '2026-01-12', fechaFin: '2026-01-18' });
});

it('calcula el mes como un rango de 30 días hasta la fecha indicada', () => {
  expect(rangoDelMes('2024-02-10')).toEqual({ fechaInicio: '2024-01-12', fechaFin: '2024-02-10' });
  expect(rangoDelMes('2026-12-13')).toEqual({ fechaInicio: '2026-11-14', fechaFin: '2026-12-13' });
});

it('valida que el rango tenga fechas reales y esté en orden', () => {
  expect(esRangoValido(rangoDelDia('2026-02-03'))).toBe(true);
  expect(esRangoValido({ fechaInicio: '2026-02-05', fechaFin: '2026-02-03' })).toBe(false);
  expect(esRangoValido({ fechaInicio: '2026-13-01', fechaFin: '2026-13-31' })).toBe(false);
});
