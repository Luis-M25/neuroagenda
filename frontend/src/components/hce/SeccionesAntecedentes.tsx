import { Button } from '@/components/ui/button';
import type { ReactNode } from 'react';

export type BloqueAntecedentes = { modulo: string; titulo: string; campos: Record<string, string> };

export const seccionesAntecedentes = [
  { titulo: 'Antecedentes Patológicos Personales', modulos: ['medicos', 'psiquiatrico'] },
  { titulo: 'Antecedentes Patológicos Familiares', modulos: ['patologicos_familiares'] },
  { titulo: 'Historia Personal', modulos: ['prenatal', 'perinatal', 'postnatal', 'educativo', 'vocacional'] },
  { titulo: 'Historia Familiar', modulos: ['familiar'] },
];

export function PanelAntecedentes({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="space-y-4 rounded-xl border border-primary-100 bg-primary-50/40 p-3 sm:p-4">
      <h4 className="font-semibold text-neutral-900">{titulo}</h4>
      {children}
    </section>
  );
}

export function SeccionesAntecedentes({ etiqueta, indice, seleccionar }: {
  etiqueta: string;
  indice: number;
  seleccionar: (indice: number) => void;
}) {
  return (
    <nav aria-label={etiqueta} className="flex flex-wrap gap-1 rounded-xl bg-neutral-100 p-1">
      {seccionesAntecedentes.map(({ titulo }, posicion) => (
        <Button key={titulo} type="button" size="sm" variant={posicion === indice ? 'primary' : 'ghost'}
          aria-pressed={posicion === indice} onClick={() => seleccionar(posicion)}>{titulo}</Button>
      ))}
    </nav>
  );
}
