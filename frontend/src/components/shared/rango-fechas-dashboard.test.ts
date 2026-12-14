import { esRangoValido, rangoDeLaSemana, rangoDelDia, rangoDelMes } from './rango-fechas-dashboard';

it('calcula la semana de lunes a domingo, incluso si el día es domingo', () => {
  expect(rangoDeLaSemana('2026-01-14')).toEqual({ fechaInicio: '2026-01-12', fechaFin: '2026-01-18' });
  expect(rangoDeLaSemana('2026-01-18')).toEqual({ fechaInicio: '2026-01-12', fechaFin: '2026-01-18' });
});

it('cierra el mes en el último día, también en febrero bisiesto', () => {
  expect(rangoDelMes('2024-02-10')).toEqual({ fechaInicio: '2024-02-01', fechaFin: '2024-02-29' });
  expect(rangoDelMes('2026-12-13')).toEqual({ fechaInicio: '2026-12-01', fechaFin: '2026-12-31' });
});

it('valida que el rango tenga fechas reales y esté en orden', () => {
  expect(esRangoValido(rangoDelDia('2026-02-03'))).toBe(true);
  expect(esRangoValido({ fechaInicio: '2026-02-05', fechaFin: '2026-02-03' })).toBe(false);
  expect(esRangoValido({ fechaInicio: '2026-13-01', fechaFin: '2026-13-31' })).toBe(false);
});
