'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { CampoClinico } from '@/components/hce/CampoClinico';
import { Button } from '@/components/ui/button';

export interface AlergiaFicha { nombre: string; descripcion: string }

/** Alergias de la ficha, con el mismo formato que en la atención: nombre y descripción. */
export function AlergiasFicha({ nombres, nuevas = [], onChange }: {
  /** Todas las alergias de la ficha, incluidas las recién escritas. */
  nombres: string[];
  nuevas?: AlergiaFicha[];
  onChange: (nombres: string[], nuevas: AlergiaFicha[]) => void;
}) {
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  // La ficha guarda la lista de nombres separada por comas.
  const conSeparador = /[,;]/.test(nombre);

  function agregar() {
    const limpio = nombre.trim();
    if (!limpio || conSeparador) return;
    onChange(
      nombres.includes(limpio) ? nombres : [...nombres, limpio],
      [...nuevas.filter((alergia) => alergia.nombre !== limpio), { nombre: limpio, descripcion: descripcion.trim() }],
    );
    setNombre('');
    setDescripcion('');
  }

  return (
    // Al salir del bloque (o con Enter) lo escrito se agrega solo: no se pierde al guardar la ficha.
    <fieldset className="min-w-0 space-y-3"
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) agregar(); }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || !(e.target instanceof HTMLInputElement)) return;
        e.preventDefault();
        agregar();
      }}>
      <legend className="sr-only">Alergias</legend>
      <CampoClinico etiqueta="Nombre de la alergia" value={nombre} onChange={setNombre} linea />
      {conSeparador && <p role="alert" className="text-xs text-danger-600">Agregue una alergia a la vez, sin comas.</p>}
      <CampoClinico etiqueta="Descripción" value={descripcion} onChange={setDescripcion} />
      <Button type="button" variant="outline" icon={<Plus size={14} aria-hidden="true" />} disabled={!nombre.trim() || conSeparador} onClick={agregar}>
        Agregar alergia
      </Button>
      {nombres.length > 0 && (
        <ul className="space-y-2">
          {nombres.map((actual, indice) => (
            <li key={`${actual}-${indice}`} className="flex items-start gap-2 rounded-lg border bg-neutral-50 px-3 py-2 text-sm">
              <div className="min-w-0 flex-1 wrap-break-word">
                <p className="font-medium text-neutral-900">{actual}</p>
                {nuevas.find((alergia) => alergia.nombre === actual)?.descripcion && (
                  <p className="whitespace-pre-wrap text-neutral-700">{nuevas.find((alergia) => alergia.nombre === actual)?.descripcion}</p>
                )}
              </div>
              <button type="button" aria-label={`Quitar ${actual}`} className="rounded-md p-1.5 hover:bg-neutral-100"
                onClick={() => onChange(nombres.filter((_, i) => i !== indice), nuevas.filter((alergia) => alergia.nombre !== actual))}>
                <X size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </fieldset>
  );
}
