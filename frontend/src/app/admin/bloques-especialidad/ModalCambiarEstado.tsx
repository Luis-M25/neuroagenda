'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { TextoArea } from '@/components/forms/CampoConContador';
import { nombreVisible } from '@/lib/nombres-persona';

export const ESTADO_LABEL: Record<string, string> = {
  HABILITADO: 'Habilitado',
  DESHABILITADO: 'Deshabilitado',
  SUSPENDIDO_TEMPORAL: 'Suspendido temporalmente',
};

export interface NuevoEstado {
  estado: 'HABILITADO' | 'DESHABILITADO' | 'SUSPENDIDO_TEMPORAL';
  desde?: string;
  hasta?: string;
  motivo: string;
}

interface Props {
  especialista: any;
  enviando: boolean;
  onCerrar: () => void;
  onGuardar: (nuevo: NuevoEstado) => void;
}

const CAMPO = 'w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm font-normal disabled:bg-neutral-100 disabled:text-neutral-400';
const ETIQUETA = 'block text-sm font-medium text-neutral-700';

export function ModalCambiarEstado({ especialista, enviando, onCerrar, onGuardar }: Props) {
  const actual = especialista.especialista || especialista;
  const [estado, setEstado] = useState<NuevoEstado['estado']>(actual.estado || 'HABILITADO');
  const [desde, setDesde] = useState<string>(actual.fechaInicioSuspension?.split('T')[0] ?? '');
  const [hasta, setHasta] = useState<string>(actual.fechaFinSuspension?.split('T')[0] ?? '');
  const [indefinido, setIndefinido] = useState(!actual.fechaFinSuspension);
  const [motivo, setMotivo] = useState('');

  const guardar = () => {
    if (estado !== 'SUSPENDIDO_TEMPORAL') return onGuardar({ estado, motivo });
    if (!desde) return toast.error('Debe ingresar fecha inicio para suspensión temporal');
    if (!indefinido && !hasta) return toast.error('Debe ingresar fecha fin o marcar Indefinido');
    if (!indefinido && hasta < desde) return toast.error('La fecha fin no puede ser anterior a la fecha inicio');
    onGuardar({ estado, desde, hasta: indefinido ? undefined : hasta, motivo });
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-neutral-900">Cambiar estado</h3>
          <button onClick={onCerrar} aria-label="Cerrar" className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
        </div>
        <p className="text-sm text-neutral-600 mb-4">{nombreVisible(actual)}</p>
        <div className="flex flex-col gap-4">
          <label className={ETIQUETA}>
            Estado
            <select value={estado} onChange={(e) => setEstado(e.target.value as NuevoEstado['estado'])} className={`${CAMPO} mt-1`}>
              {Object.entries(ESTADO_LABEL).map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}
            </select>
          </label>
          {estado === 'SUSPENDIDO_TEMPORAL' && (
            <>
              <label className={ETIQUETA}>
                Fecha inicio
                <input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className={`${CAMPO} mt-1`} />
              </label>
              <label className={ETIQUETA}>
                Fecha fin
                <input type="date" value={indefinido ? '' : hasta} disabled={indefinido} onChange={(e) => setHasta(e.target.value)} className={`${CAMPO} mt-1`} />
              </label>
              <label className="flex items-center gap-2 text-sm text-neutral-600 cursor-pointer">
                <input type="checkbox" checked={indefinido} onChange={(e) => { setIndefinido(e.target.checked); if (e.target.checked) setHasta(''); }}
                  className="rounded border-neutral-300 text-primary-600 focus:ring-primary-500" />
                Indefinido (sin fecha de fin)
              </label>
            </>
          )}
          {estado !== 'HABILITADO' && (
            <label className={ETIQUETA}>
              Motivo
              <TextoArea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={500}
                placeholder="Obligatorio si hay citas que cancelar" className={`${CAMPO} mt-1 resize-none`} />
            </label>
          )}
        </div>
        <div className="flex justify-end gap-2 mt-6">
          <button onClick={onCerrar} className="px-4 py-2 border border-neutral-300 rounded-lg hover:bg-neutral-50 text-sm">Cancelar</button>
          <Button onClick={guardar} disabled={enviando}>Guardar</Button>
        </div>
      </div>
    </div>
  );
}
