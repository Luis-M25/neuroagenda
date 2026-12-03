'use client';

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { medicamentosCatalogoApi, type MedicamentoCatalogo } from '@/lib/api/medicamentos-catalogo.api';
import { EditorCatalogoMedicamentos } from './EditorCatalogoMedicamentos';

export function ConfiguracionMedicamentos() {
  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div className="border-b border-neutral-100 pb-4">
        <h2 className="text-lg font-semibold text-neutral-900">Catálogo de medicamentos para recetas</h2>
        <p className="mt-1 text-sm text-neutral-600">Los medicamentos activos están disponibles para todas las especialidades.</p>
      </div>
      <CatalogoAdmision />
    </Card>
  );
}

function CatalogoAdmision() {
  const [items, setItems] = useState<MedicamentoCatalogo[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vigente = true;
    medicamentosCatalogoApi.listar()
      .then((data) => { if (vigente) setItems(data); })
      .catch(() => { if (vigente) setError(true); });
    return () => { vigente = false; };
  }, []);

  if (error) return <p role="alert">No se pudo cargar el catálogo.</p>;
  if (!items) return <p role="status">Cargando medicamentos…</p>;
  return <EditorCatalogoMedicamentos items={items} puedeCambiarEstado
    onGuardar={(item) => setItems((prev) => [...(prev ?? []).filter((actual) => actual.id !== item.id), item])} />;
}
