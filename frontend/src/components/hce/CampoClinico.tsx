'use client';

import { useId } from 'react';
import { TextoArea, TextoInput } from '@/components/forms/CampoConContador';

const ESTILO = 'block w-full border rounded-lg px-3 py-2 text-sm outline-hidden focus:ring-2 focus:ring-primary-500 disabled:bg-neutral-50';

interface Props {
  etiqueta: string;
  value: string;
  onChange: (valor: string) => void;
  disabled?: boolean;
  placeholder?: string;
  /** Una sola línea (nombres) en lugar de área de texto. */
  linea?: boolean;
}

/** Campo de la historia clínica con el estilo de la evaluación neuroconductual. */
export function CampoClinico({ etiqueta, value, onChange, disabled, placeholder, linea }: Props) {
  const id = useId();
  const comunes = { id, value, disabled, placeholder, className: ESTILO };
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium mb-1">{etiqueta}</label>
      {linea
        ? <TextoInput {...comunes} onChange={(e) => onChange(e.target.value)} />
        : <TextoArea {...comunes} rows={2} onChange={(e) => onChange(e.target.value)} />}
    </div>
  );
}
