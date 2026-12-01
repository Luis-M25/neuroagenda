'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { TextoArea } from '@/components/forms/CampoConContador';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api/client';
import { SeccionHce } from './SeccionHce';

type Datos = Record<string, string>;
type Evaluacion = {
  limite: number;
  bloques: Array<{ titulo: string; campos: Record<string, string> }>;
  datos: Datos;
};

export function ModulosEvaluacionEspecializada({ modulos, consultaId, editable, visible, titulo, orden }: {
  modulos: Map<string, { label: string }> | null;
  consultaId?: string | null;
  editable: boolean;
  visible: (modulo: string) => boolean;
  titulo: (modulo: string, label: string) => string;
  orden: (modulo: string) => number;
}) {
  return Array.from(modulos ?? [])
    .filter(([modulo]) => modulo.startsWith('evaluacion_especializada_') && visible(modulo))
    .map(([modulo, { label }]) => (
      <SeccionHce key={modulo} titulo={titulo(modulo, label)} orden={orden(modulo)} defaultCollapsed keepMounted deferMount>
        {consultaId ? <Formulario key={consultaId} consultaId={consultaId} modulo={modulo} editable={editable} />
          : <p className="text-sm text-neutral-600">Inicie la atención para registrar este módulo.</p>}
      </SeccionHce>
    ));
}

function Formulario({ consultaId, modulo, editable }: { consultaId: string; modulo: string; editable: boolean }) {
  const ruta = `/hce/consulta/${encodeURIComponent(consultaId)}/evaluacion-especializada`;
  const [registro, setRegistro] = useState<Evaluacion | null>(null);
  const [cambios, setCambios] = useState<Datos>({});
  const [error, setError] = useState(false);
  const [intento, setIntento] = useState(0);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    apiClient<Evaluacion>(`${ruta}?modulo=${encodeURIComponent(modulo)}`, { signal: controller.signal })
      .then((resultado) => { if (!controller.signal.aborted) setRegistro(resultado); })
      .catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [ruta, modulo, intento]);

  async function guardar() {
    if (!editable || !registro || guardando) return;
    setGuardando(true);
    try {
      const datos = await apiClient<Datos>(ruta, { method: 'PATCH', body: JSON.stringify(cambios) });
      setRegistro({ ...registro, datos });
      setCambios({});
      toast.success('Módulo guardado');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo guardar la evaluación');
    } finally {
      setGuardando(false);
    }
  }

  if (error) return (
    <div className="space-y-2">
      <p role="alert" className="text-sm text-neutral-700">No se pudo cargar la evaluación.</p>
      <Button type="button" variant="outline" onClick={() => { setError(false); setIntento((valor) => valor + 1); }}>
        Reintentar
      </Button>
    </div>
  );
  if (!registro) return <p role="status" className="text-sm text-neutral-600">Cargando evaluación…</p>;
  return (
    <div className="space-y-3">
      <p className="text-sm text-neutral-600">Completa los campos que correspondan a esta consulta.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {Object.entries(registro.bloques[0]?.campos ?? {}).map(([campo, etiqueta]) => (
          <label key={campo} className="space-y-1 text-sm text-neutral-700">
            <span>{etiqueta}</span>
            <TextoArea rows={2} maxLength={registro.limite} disabled={guardando} readOnly={!editable}
              className="w-full rounded-lg border border-neutral-300 px-2 py-1.5"
              value={cambios[campo] ?? registro.datos[campo] ?? ''}
              onChange={(evento) => setCambios((prev) => ({ ...prev, [campo]: evento.target.value }))} />
          </label>
        ))}
      </div>
      {editable && (
        <Button type="button" onClick={guardar} disabled={guardando || !Object.keys(cambios).length}>
          {guardando ? 'Guardando…' : 'Guardar'}
        </Button>
      )}
    </div>
  );
}
