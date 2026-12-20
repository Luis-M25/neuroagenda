import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface Props {
  titulo: string;
  accion: string;
  guardando: boolean;
  onGuardar: () => void;
  onClose: () => void;
  ancho?: string;
  children: ReactNode;
}

export function ModalCuenta({ titulo, accion, guardando, onGuardar, onClose, ancho = 'max-w-md', children }: Props) {
  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center pt-10 pb-10 overflow-y-auto">
      <div className={cn('bg-white rounded-xl shadow-2xl w-full mx-4', ancho)}>
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-lg font-bold">{titulo}</h2>
          <button type="button" aria-label="Cerrar" onClick={onClose} className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
        </div>
        <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">{children}</div>
        <div className="flex items-center justify-end gap-2 p-6 border-t">
          <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg hover:bg-neutral-50 text-sm">Cancelar</button>
          <Button onClick={onGuardar} disabled={guardando}>{guardando ? 'Guardando...' : accion}</Button>
        </div>
      </div>
    </div>
  );
}
