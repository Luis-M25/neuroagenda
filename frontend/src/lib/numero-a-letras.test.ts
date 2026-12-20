import { numeroALetras } from './numero-a-letras';

describe('numeroALetras', () => {
  it.each([
    [1, 'uno'],
    [2, 'dos'],
    [10, 'diez'],
    [11, 'once'],
    [16, 'dieciséis'],
    [20, 'veinte'],
    [21, 'veintiuno'],
    [30, 'treinta'],
    [35, 'treinta y cinco'],
    [100, 'cien'],
    [101, 'ciento uno'],
    [215, 'doscientos quince'],
    [1000, 'mil'],
    [2000, 'dos mil'],
    [21000, 'veintiun mil'],
    [100000, 'cien mil'],
    [1500000, 'un millón quinientos mil'],
    ['1,5', 'uno punto cinco'],
    ['0', 'cero'],
  ])('convierte %s a %s', (valor, esperado) => {
    expect(numeroALetras(valor)).toBe(esperado);
  });

  it.each(['', 'abc', '1 2', '-1', '1.2.3'])('devuelve vacío para entradas no numéricas: %s', (valor) => {
    expect(numeroALetras(valor)).toBe('');
  });
});
