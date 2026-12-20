const unidades = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve'];
const hastaVeinte = [
  ...unidades, 'diez', 'once', 'doce', 'trece', 'catorce', 'quince',
  'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte',
];
const decenas = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const centenas = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos',
  'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

function grupo(n: number): string {
  if (n === 100) return 'cien';
  if (n >= 100) return [centenas[Math.floor(n / 100)], n % 100 ? grupo(n % 100) : ''].filter(Boolean).join(' ');
  if (n <= 20) return hastaVeinte[n];
  if (n < 30) return `veinti${unidades[n % 10]}`;
  return [decenas[Math.floor(n / 10)], n % 10 ? unidades[n % 10] : ''].filter(Boolean).join(' y ');
}

export function numeroALetras(cantidad: string | null): string {
  if (cantidad === null) return '';
  const [entero, decimal] = cantidad.split('.');
  const n = Number(entero);
  const millones = Math.floor(n / 1_000_000);
  const miles = Math.floor(n / 1000) % 1000;
  const resto = n % 1000;
  const partes = [
    millones === 1 ? 'un millón' : millones ? `${grupo(millones)} millones` : '',
    miles === 1 ? 'mil' : miles ? `${grupo(miles).replace(/uno$/, 'un')} mil` : '',
    resto || n === 0 ? grupo(resto) : '',
    decimal ? `punto ${[...decimal].map((digito) => unidades[Number(digito)]).join(' ')}` : '',
  ];
  return partes.filter(Boolean).join(' ');
}
