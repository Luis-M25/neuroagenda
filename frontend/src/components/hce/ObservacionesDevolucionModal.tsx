'use client';

import { useState } from 'react';
import { hceApi } from '@/lib/api-client';
import { useCarga } from '@/hooks/useCarga';
import { toast } from 'sonner';
import { Loader2, MessageSquare, X } from 'lucide-react';
import { TextoArea } from '@/components/forms/CampoConContador';

interface ObservacionesDevolucionModalProps {
  isOpen: boolean;
  consultaId: string | null;
  editable: boolean;
  initialValue?: string;
  onClose: () => void;
  onSaved?: (value: string) => void;
}

/**
 * Observaciones / recomendaciones adicionales de la Devolución de resultados
 * de Optometría. Se imprime en el bloque homónimo del PDF oficial.
 */
export function ObservacionesDevolucionModal(props: ObservacionesDevolucionModalProps) {
  if (!props.isOpen) return null;
  return <EditorObservaciones key={props.consultaId ?? ''} {...props} />;
}

function EditorObservaciones({
  consultaId,
  editable,
  initialValue,
  onClose,
  onSaved,
}: ObservacionesDevolucionModalProps) {
  const [texto, setTexto] = useState(initialValue || '');
  const [saving, setSaving] = useState(false);

  // Al abrir, precarga lo que ya está guardado en el informe (fuente autoritativa);
  // si aún no hay informe, se mantiene el valor inicial.
  const { cargando: loading } = useCarga(consultaId ? `optometria:${consultaId}` : null, () => hceApi.getOptometria(consultaId!),
    { alCargar: (d: any) => setTexto(d?.recomendaciones || initialValue || '') });

  const guardar = async () => {
    if (!consultaId) {
      toast.error('No hay consulta HCE');
      return;
    }
    if (!texto.trim()) {
      toast.error('Escriba las observaciones / recomendaciones adicionales');
      return;
    }
    setSaving(true);
    try {
      const saved: any = await hceApi.saveOptometria(consultaId, { recomendaciones: texto.trim() });
      const value = saved?.recomendaciones || texto.trim();
      toast.success('Observaciones de devolución guardadas');
      onSaved?.(value);
      onClose();
    } catch (e: any) {
      toast.error(e.message || 'No se pudieron guardar las observaciones');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="hce-modal hce-textos-compactos">
      <div className="hce-dialogo" role="dialog" aria-label="Observaciones de devolución">
        <div className="hce-dialogo-cabecera">
          <div className="flex items-center gap-2">
            <MessageSquare size={18} className="text-primary-600" />
            <div>
              <h2 className="text-lg font-bold text-neutral-900">Observaciones de devolución</h2>
              <p className="text-xs text-neutral-500">Optometría · Devolución de resultados</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-neutral-100 rounded-lg" aria-label="Cerrar">
            <X size={20} />
          </button>
        </div>

        <div className="hce-dialogo-cuerpo space-y-2">
          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">
              Observaciones / recomendaciones adicionales *
            </label>
            <TextoArea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              rows={6}
              disabled={!editable || loading}
              placeholder="Ej: Uso de lentes monofocales con protección UV y antirreflejo. Lágrimas artificiales 4-6 horas, una gota en ambos ojos. Por siempre."
              className="w-full border rounded-lg px-3 py-2 text-sm outline-hidden focus:ring-2 focus:ring-primary-500 disabled:bg-neutral-50 disabled:text-neutral-600"
            />
          </div>
          <p className="text-[11px] text-neutral-500">
            Este texto se imprime en <strong>OBSERVACIONES / RECOMENDACIONES ADICIONALES</strong> de la
            Devolución de resultados. Es obligatorio para firmar la HC.
          </p>
          {loading && (
            <p className="text-xs text-neutral-400 flex items-center gap-1">
              <Loader2 size={12} className="animate-spin" /> Cargando observaciones guardadas…
            </p>
          )}
          {!editable && (
            <p className="text-xs text-warning-600">La HC ya está firmada; las observaciones no se pueden modificar.</p>
          )}
        </div>

        <div className="hce-dialogo-pie">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg text-sm">
            {editable ? 'Cancelar' : 'Cerrar'}
          </button>
          {editable && (
            <button
              onClick={guardar}
              disabled={saving || loading}
              className="px-4 py-2 bg-primary-800 text-white rounded-lg text-sm flex items-center gap-1 hover:bg-primary-900 disabled:opacity-50"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <MessageSquare size={14} />}
              {saving ? 'Guardando...' : 'Guardar observaciones'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
