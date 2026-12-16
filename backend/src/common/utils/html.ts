const ENTIDADES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Fragmento HTML ya escapado: `html` lo inserta tal cual, sin escaparlo otra vez. */
export class HtmlSeguro {
  constructor(readonly contenido: string) {}

  toString(): string {
    return this.contenido;
  }
}

export function escaparHtml(valor: unknown): string {
  return String(valor ?? '').replace(/[&<>"']/g, (caracter) => ENTIDADES[caracter]);
}

/**
 * Plantilla para HTML que incluye datos de usuarios, como los correos. El backend guarda el texto tal como
 * llega, así que cada valor interpolado se escapa aquí, al generar el HTML.
 */
export function html(partes: TemplateStringsArray, ...valores: unknown[]): HtmlSeguro {
  let contenido = partes[0];
  valores.forEach((valor, i) => {
    contenido += (valor instanceof HtmlSeguro ? valor.contenido : escaparHtml(valor)) + partes[i + 1];
  });
  return new HtmlSeguro(contenido);
}
