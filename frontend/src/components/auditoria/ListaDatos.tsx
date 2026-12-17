import type { ReactNode } from 'react';
import { camposVisibles, etiquetaCampo, textoValor } from './formato';

/** Un dato por línea: «Etiqueta: valor», a una columna; en móvil, apilados. */
export function Dato({ etiqueta, children }: { etiqueta: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-3 py-1 sm:grid-cols-[11rem_minmax(0,1fr)]">
      <dt className="font-semibold text-neutral-700">{etiqueta}:</dt>
      <dd className="min-w-0 whitespace-pre-wrap wrap-anywhere text-neutral-900">{children}</dd>
    </div>
  );
}

export function ValorDato({ valor, conAutoria, campo }: { valor: unknown; conAutoria: boolean; campo?: string }): ReactNode {
  if (Array.isArray(valor)) {
    return (
      <ul className="space-y-1">
        {valor.map((item, indice) => <li key={indice}><ValorDato valor={item} conAutoria={conAutoria} campo={campo} /></li>)}
      </ul>
    );
  }
  if (typeof valor === 'object' && valor !== null) {
    return <ListaDatos datos={valor as Record<string, unknown>} conAutoria={conAutoria} />;
  }
  return valor === null || valor === undefined || valor === '' ? '—' : textoValor(valor as string, campo);
}

export function ListaDatos({ datos, conAutoria }: { datos: Record<string, unknown>; conAutoria: boolean }) {
  return (
    <dl className="min-w-0">
      {camposVisibles(datos, conAutoria).map(([campo, valor]) => (
        <Dato key={campo} etiqueta={etiquetaCampo(campo)}><ValorDato valor={valor} conAutoria={conAutoria} campo={campo} /></Dato>
      ))}
    </dl>
  );
}
