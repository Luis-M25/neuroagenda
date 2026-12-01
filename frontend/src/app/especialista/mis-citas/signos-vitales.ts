const campos = [
  ['frecuenciaCardiaca', 'Frecuencia cardíaca'],
  ['temperatura', 'Temperatura'],
  ['peso', 'Peso'],
  ['talla', 'Talla'],
  ['dolorEVA', 'Dolor'],
] as const;

export function calcularImc(peso: string, talla: string): number | undefined {
  const kg = Number(peso.trim().replace(',', '.'));
  const cm = Number(talla.trim().replace(',', '.'));
  if (kg <= 0 || cm <= 0) return;
  const imc = kg / (cm / 100) ** 2;
  if (Number.isFinite(imc)) return Number(imc.toFixed(1));
}

export function prepararSignosVitales(form: Record<string, string>) {
  const mediciones: Partial<Record<(typeof campos)[number][0], number>> = {};
  for (const [campo, etiqueta] of campos) {
    const texto = form[campo]?.trim().replace(',', '.');
    if (!texto) continue;
    const valor = Number(texto);
    if (!/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(texto) || !Number.isFinite(valor)) {
      throw new Error(`${etiqueta}: ingrese un número válido.`);
    }
    if (campo === 'frecuenciaCardiaca' && (!Number.isInteger(valor) || valor <= 0 || valor > 2147483647)) {
      throw new Error('Frecuencia cardíaca: ingrese un número entero positivo.');
    }
    if (campo === 'dolorEVA' && (!Number.isInteger(valor) || valor < 0 || valor > 10)) {
      throw new Error('Dolor: ingrese un número entero entre 0 y 10.');
    }
    if ((campo === 'peso' || campo === 'talla') && valor <= 0) {
      throw new Error(`${etiqueta}: ingrese un valor mayor que cero.`);
    }
    mediciones[campo] = valor;
  }
  return {
    ...mediciones,
    presionArterial: form.presionArterial.trim() || undefined,
    observaciones: form.observaciones.trim() || undefined,
    imc: calcularImc(form.peso, form.talla),
  };
}
