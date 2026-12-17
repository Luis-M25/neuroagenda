'use client';

import { useState, type ReactNode } from 'react';
import { Ban, X } from 'lucide-react';
import { toast } from 'sonner';
import { TextoArea } from '@/components/forms/CampoConContador';
import { hoy } from '../hooks/cambio-estado';

export interface DatosSuspension {
  desde: string;
  hasta?: string;
  motivo: string;
}

interface Props {
  titulo: string;
  descripcion: ReactNode;
  textoBoton: string;
  enviando: boolean;
  onCerrar: () => void;
  onSuspender: (datos: DatosSuspension) => void;
}

const CAMPO = 'w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm font-normal disabled:bg-neutral-100 disabled:text-neutral-400';
const ETIQUETA = 'block text-sm font-medium text-neutral-700';

/** Formulario de suspensión temporal, para uno o varios especialistas. */
export function ModalSuspension({ titulo, descripcion, textoBoton, enviando, onCerrar, onSuspender }: Props) {
  const [desde, setDesde] = useState(hoy);
  const [hasta, setHasta] = useState('');
  const [indefinido, setIndefinido] = useState(false);
  const [motivo, setMotivo] = useState('');

  const enviar = () => {
    if (!desde) return toast.error('La fecha de inicio es obligatoria');
    if (!indefinido && !hasta) return toast.error('Debe ingresar fecha fin o marcar Indefinido');
    if (!indefinido && hasta < desde) return toast.error('La fecha fin no puede ser anterior a la fecha inicio');
    onSuspender({ desde, hasta: indefinido ? undefined : hasta, motivo });
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-neutral-900">{titulo}</h3>
          <button onClick={onCerrar} aria-label="Cerrar" className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
        </div>
        <p className="text-sm text-neutral-600 mb-4">{descripcion}</p>
        <div className="flex flex-col gap-4">
          <label className={ETIQUETA}>
            Motivo
            <TextoArea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={3} maxLength={500}
              placeholder="Motivo de la suspensión (obligatorio si hay citas que cancelar)" className={`${CAMPO} mt-1 resize-none`} />
          </label>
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
        </div>
        <div className="flex justify-end gap-2 mt-6">
          <button onClick={onCerrar} className="px-4 py-2 border border-neutral-300 rounded-lg text-sm hover:bg-neutral-50">Cancelar</button>
          <button onClick={enviar} disabled={enviando}
            className="flex items-center gap-1.5 px-4 py-2 bg-orange-600 text-white rounded-lg text-sm hover:bg-orange-700 disabled:opacity-50">
            <Ban size={16} /> {enviando ? 'Suspendiendo...' : textoBoton}
          </button>
        </div>
      </div>
    </div>
  );
}
