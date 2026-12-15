'use client';

import { useEffect, useId, useState } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';
import { Button } from './button';
import { DialogoModal } from './dialogo-modal';
import { cn } from '@/lib/utils';

export interface OpcionesConfirmacion {
  titulo: string;
  mensaje?: string;
  /** Texto del botón que confirma, en infinitivo: «Eliminar», «Cancelar cita»… */
  confirmar?: string;
  /** Texto del botón que desiste. */
  cancelar?: string;
  /** Acción destructiva o irreversible: botón rojo e icono de advertencia. */
  peligro?: boolean;
}

type Pendiente = OpcionesConfirmacion & { responder: (valor: boolean) => void };

let mostrar: ((pendiente: Pendiente) => void) | null = null;

/**
 * Pide confirmación con el diálogo del sistema en lugar de la ventana del navegador.
 * Resuelve `true` si la persona confirma y `false` si cierra o cancela.
 */
export function confirmar(opciones: OpcionesConfirmacion): Promise<boolean> {
  return new Promise((resolve) => {
    if (!mostrar) {
      // Sin el anfitrión montado (por ejemplo, en una prueba aislada) se recurre al navegador.
      resolve(typeof window !== 'undefined' && window.confirm([opciones.titulo, opciones.mensaje].filter(Boolean).join('\n\n')));
      return;
    }
    mostrar({ ...opciones, responder: resolve });
  });
}

/** Se monta una sola vez en la aplicación (ToastProvider). */
export function ConfirmacionHost() {
  const [cola, setCola] = useState<Pendiente[]>([]);
  const tituloId = useId();
  const actual = cola[0];

  useEffect(() => {
    mostrar = (pendiente) => setCola((previa) => [...previa, pendiente]);
    return () => { mostrar = null; };
  }, []);

  if (!actual) return null;
  const responder = (valor: boolean) => {
    actual.responder(valor);
    setCola((previa) => previa.slice(1));
  };
  const Icono = actual.peligro ? AlertTriangle : HelpCircle;

  return (
    <DialogoModal tituloId={tituloId} onClose={() => responder(false)} className="max-w-md">
      <div className="flex gap-4 p-6">
        <span aria-hidden="true" className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
          actual.peligro ? 'bg-danger-50 text-danger-600' : 'bg-primary-50 text-primary-700')}>
          <Icono size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={tituloId} className="text-base font-semibold text-neutral-900">{actual.titulo}</h2>
          {actual.mensaje && <p className="mt-1.5 text-sm leading-relaxed text-neutral-600">{actual.mensaje}</p>}
        </div>
      </div>
      <div className="flex flex-col-reverse gap-2 border-t border-neutral-100 bg-neutral-50 px-6 py-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" autoFocus onClick={() => responder(false)}>{actual.cancelar ?? 'Cancelar'}</Button>
        <Button type="button" variant={actual.peligro ? 'danger' : 'primary'} onClick={() => responder(true)}>
          {actual.confirmar ?? 'Aceptar'}
        </Button>
      </div>
    </DialogoModal>
  );
}
