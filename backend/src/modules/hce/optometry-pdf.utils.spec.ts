import { calcularEdad, formatDate } from './optometry-pdf.utils';

describe('fechas de los PDF en hora de Ecuador', () => {
  const zona = process.env.TZ;
  beforeAll(() => { process.env.TZ = 'America/Guayaquil'; });
  afterAll(() => {
    if (zona === undefined) delete process.env.TZ;
    else process.env.TZ = zona;
  });

  it('no atrasa un día la fecha de nacimiento', () => {
    expect(formatDate(new Date('1965-02-10'))).toBe('10/02/1965');
    expect(formatDate('1965-02-10')).toBe('10/02/1965');
  });

  it('mantiene la hora local en las marcas de tiempo', () => {
    expect(formatDate(new Date('2026-12-17T03:30:00Z'))).toBe('16/12/2026');
  });

  it('cumple años el día que corresponde y no la víspera', () => {
    const nacimiento = new Date('1965-02-10');
    expect(calcularEdad(nacimiento, new Date('2026-02-09T12:00:00-05:00'))).toMatch(/^60 /);
    expect(calcularEdad(nacimiento, new Date('2026-02-10T12:00:00-05:00'))).toMatch(/^61 /);
  });
});
