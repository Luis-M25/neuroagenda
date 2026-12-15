'use client';

import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function DialogoModal({ tituloId, onClose, className, children }: {
  tituloId: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    const activador = document.activeElement;
    dialogo.showModal();
    return () => {
      dialogo.close();
      if (activador instanceof HTMLElement && activador.isConnected) {
        activador.focus({ preventScroll: true });
      }
    };
  }, []);

  return (
    <dialog ref={ref} aria-labelledby={tituloId}
      className={cn('fixed inset-0 m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] overflow-auto rounded-xl bg-white p-0 shadow-2xl backdrop:bg-black/50', className)}
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      {children}
    </dialog>
  );
}
