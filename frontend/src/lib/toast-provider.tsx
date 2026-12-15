'use client';

import { ReactNode } from 'react';
import { Toaster } from 'sonner';
import { ConfirmacionHost } from '@/components/ui/confirmar';

/** Mensajes emergentes y diálogo de confirmación comunes a todo el sistema. */
export function ToastProvider({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Toaster position="top-right" richColors closeButton duration={5000} visibleToasts={4}
        toastOptions={{
          classNames: {
            toast: 'rounded-xl border shadow-lg font-sans text-sm gap-3',
            title: 'font-semibold',
            description: 'text-neutral-600',
            closeButton: 'border-neutral-200',
          },
        }} />
      <ConfirmacionHost />
    </>
  );
}
