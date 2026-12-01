const UNIDADES = [
  'cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve',
];

const DECENAS = [
  '', '', '', '', '', '', '', '', '', '',
  'diez', 'once', 'doce', 'trece', 'catorce', 'quince',
  'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte',
];

const CENTENAS = [
  '', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos',
  'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos',
];

function grupo(n: number): string {
  if (n <= 0) return '';
  if (n < 10) return UNIDADES[n];
  if (n < 21) return DECENAS[n];
  if (n < 30) return `veinti${UNIDADES[n - 20]}`;
  const decenas = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'][Math.floor(n / 10)];
  const unidad = n % 10;
  return unidad ? `${decenas} y ${UNIDADES[unidad]}` : decenas;
}

function cien(n: number): string {
  const centena = Math.floor(n / 100);
  const resto = n % 100;
  const prefijo = n === 100 ? 'cien' : CENTENAS[centena];
  return resto ? `${prefijo} ${grupo(resto)}` : prefijo;
}

function parte(n: number): string {
  if (n < 100) return grupo(n);
  if (n < 1000) return cien(n);
  return '';
}

function enteroALetras(n: number): string {
  if (n === 0) return 'cero';
  if (n >= 1_000_000_000) return '';

  const millones = Math.floor(n / 1_000_000);
  const miles = Math.floor((n % 1_000_000) / 1000);
  const unidades = n % 1000;
  const partes: string[] = [];

  if (millones) partes.push(millones === 1 ? 'un millón' : `${parte(millones)} millones`);
  if (miles) {
    const textoMiles = miles === 1 ? 'mil' : `${parte(miles).replace(/uno$/, 'un')} mil`;
    partes.push(textoMiles);
  }
  if (unidades) partes.push(parte(unidades));
  return partes.join(' ');
}

/** Convierte un número escrito en la receta a su forma en letras (1 → «uno»). */
export function numeroALetras(valor: string | number | null | undefined): string {
  const texto = String(valor ?? '').trim().replace(',', '.');
  if (!texto) return '';
  if (!/^\d+(?:\.\d+)?$/.test(texto)) return '';

  const [enteros, decimales] = texto.split('.');
  const numero = Number(enteros);
  const resultado = enteroALetras(numero);
  if (!resultado) return '';
  if (decimales === undefined) return resultado;

  const digitos = decimales.split('').map((digito) => UNIDADES[Number(digito)]).join(' ');
  return `${resultado} punto ${digitos}`;
}
