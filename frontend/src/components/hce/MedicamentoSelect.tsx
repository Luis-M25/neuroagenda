'use client';

import { useEffect, useState } from 'react';
import { SearchableSelect } from '@/components/shared/SearchableSelect';
import {
  medicamentosCatalogoApi, type CatalogoEspecialista, type MedicamentoCatalogo,
} from '@/lib/api/medicamentos-catalogo.api';
import { LIMITE_MEDICAMENTO, nombreMedicamento } from './medicamento-catalogo.campos';
import { TextoInput } from '@/components/forms/CampoConContador';

const MANUAL = 'manual';

export function useCatalogoReceta(habilitado: boolean) {
  const [catalogo, setCatalogo] = useState<CatalogoEspecialista | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    setCatalogo(null);
    setError(false);
    if (!habilitado) return;
    let vigente = true;
    medicamentosCatalogoApi.propios()
      .then((data) => { if (vigente) setCatalogo(data); })
      .catch(() => { if (vigente) setError(true); });
    return () => { vigente = false; };
  }, [habilitado]);

  return { catalogo, error };
}

export function MedicamentoSelect({ items, nombre, id, seleccionado, onElegir, onNombre }: {
  items: MedicamentoCatalogo[];
  nombre: string;
  id?: string;
  seleccionado: string;
  onElegir: (item: MedicamentoCatalogo | 'manual' | undefined) => void;
  onNombre: (texto: string) => void;
}) {
  const textoLibre = id === MANUAL || (!id && !!nombre);
  const options = [
    ...items.map((item) => ({ value: item.id, label: nombreMedicamento(item) })),
    { value: MANUAL, label: 'Otro (ingresar manualmente)' },
  ];
  if (id && id !== MANUAL && !items.some((item) => item.id === id)) options.unshift({ value: id, label: nombre });

  return (
    <div className="space-y-1">
      <span className="block text-[11px] font-medium text-neutral-500">Medicamento (DCI) *</span>
      <SearchableSelect options={options} value={id ?? (textoLibre ? MANUAL : '')}
        selectedLabel={id && id !== MANUAL ? seleccionado : undefined}
        ariaLabel="Buscar medicamento del catálogo" placeholder="Buscar por nombre o concentración"
        onChange={(value) => onElegir(value === MANUAL ? MANUAL : items.find((item) => item.id === value))} />
      {textoLibre && <label className="block text-xs font-medium text-neutral-700">
        <span className="mb-0.5 block">Medicamento <span aria-hidden="true">*</span></span>
        <TextoInput aria-label="Nombre del medicamento (DCI)" maxLength={LIMITE_MEDICAMENTO.medicamento} value={nombre}
          onChange={(event) => onNombre(event.target.value)} autoComplete="off" placeholder="Escribe el nombre del medicamento"
          className="w-full" />
      </label>}
    </div>
  );
}
