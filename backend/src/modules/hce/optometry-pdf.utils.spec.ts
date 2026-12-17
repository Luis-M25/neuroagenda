import { calcularEdad, formatDate } from './optometry-pdf.utils';

// No depende de la zona del equipo: CI corre en UTC y el servidor en hora de Ecuador.
describe('fechas de los PDF', () => {
  afterEach(() => jest.restoreAllMocks());

  it('lee en UTC las columnas de solo fecha para no atrasarlas un día en Ecuador', () => {
    const formato = jest.spyOn(Date.prototype, 'toLocaleDateString');

    expect(formatDate(new Date('1965-02-10'))).toBe('10/02/1965');
    expect(formato).toHaveBeenCalledWith('es-EC', expect.objectContaining({ timeZone: 'UTC' }));
  });

  it('deja las marcas de tiempo en la hora local del servidor', () => {
    const formato = jest.spyOn(Date.prototype, 'toLocaleDateString');

    formatDate(new Date('2026-12-17T03:30:00Z'));

    expect(formato.mock.calls[0][1]).not.toHaveProperty('timeZone');
  });

  it('cumple años el día que corresponde y no la víspera', () => {
    const nacimiento = new Date('1965-02-10');
    expect(calcularEdad(nacimiento, new Date(2026, 1, 9, 12))).toBe('60 años');
    expect(calcularEdad(nacimiento, new Date(2026, 1, 10, 12))).toBe('61 años');
  });
});
