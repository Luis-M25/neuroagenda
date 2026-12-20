'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api/client';
import { CampoClinico } from './CampoClinico';

export interface EvolucionRegistrada {
  id: string;
  createdAt: string;
  nota?: string | null;
  subjetivo?: string | null;
  objetivo?: string | null;
  analisis?: string | null;
  plan?: string | null;
}

export function EvolucionPanel({ consultaId, evoluciones, editable, vacio, onChange }: {
  consultaId: string | null;
  evoluciones: EvolucionRegistrada[];
  editable: boolean;
  /** Qué decir cuando no hay ninguna y no se puede agregar. */
  vacio: string;
  onChange: (actualizar: (previas: EvolucionRegistrada[]) => EvolucionRegistrada[]) => void;
}) {
  const [nota, setNota] = useState('');
  const [guardando, setGuardando] = useState(false);
  const enCurso = useRef(false);

  async function agregar(evento: FormEvent) {
    evento.preventDefault();
    if (!consultaId || !nota.trim() || enCurso.current) return;
    enCurso.current = true;
    setGuardando(true);
    try {
      const creada = await apiClient<EvolucionRegistrada>(`/hce/consulta/${consultaId}/evolucion`, { method: 'POST', body: JSON.stringify({ nota }) });
      onChange((previas) => [...previas, creada]);
      setNota('');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo guardar la evolución.');
    } finally {
      enCurso.current = false;
      setGuardando(false);
    }
  }

  return (
    <div className="space-y-3">
      {!editable && evoluciones.length === 0 && <p className="text-sm text-neutral-600">{vacio}</p>}
      {editable && (
        <form onSubmit={agregar} className="space-y-3">
          <CampoClinico etiqueta="Evolución del paciente" value={nota} onChange={setNota} disabled={guardando} />
          <Button type="submit" icon={<Plus size={14} aria-hidden="true" />} loading={guardando} disabled={!nota.trim()}>
            Agregar evolución
          </Button>
        </form>
      )}
      {evoluciones.length > 0 && (
        <ul className="space-y-2">
          {evoluciones.map((evolucion) => (
            <li key={evolucion.id} className="flex items-start gap-2 rounded-lg border bg-neutral-50 px-3 py-2 text-sm">
              <div className="min-w-0 flex-1 wrap-break-word">
                <p className="whitespace-pre-wrap text-neutral-900">
                  {evolucion.nota || [evolucion.subjetivo, evolucion.objetivo, evolucion.analisis, evolucion.plan].filter(Boolean).join('\n')}
                </p>
                <p className="mt-1 text-xs text-neutral-600">{new Date(evolucion.createdAt).toLocaleString('es-EC')}</p>
              </div>
              <BotonRegistro entidad="Evolucion" id={evolucion.id} titulo="evolución" datos={evolucion} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
