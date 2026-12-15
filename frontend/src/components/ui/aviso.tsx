import type { ReactNode } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

export type TipoAviso = 'error' | 'advertencia' | 'info' | 'exito';

const ICONOS = { error: AlertCircle, advertencia: AlertTriangle, info: Info, exito: CheckCircle2 } as const;
const COLOR_ICONO = { error: 'text-danger-600', advertencia: 'text-warning-600', info: 'text-info-600', exito: 'text-success-600' } as const;

/** Clases del aviso común, para cajas que ya tienen su propia estructura interna. */
export const avisoClase = (tipo: TipoAviso) => `aviso aviso-${tipo}`;

/**
 * Mensaje en pantalla con el estilo único del sistema.
 * Los errores y advertencias se anuncian a lectores de pantalla (role="alert"); la información y el éxito, como estado.
 */
export function Aviso({ tipo = 'info', titulo, children, accion, className }: {
  tipo?: TipoAviso;
  titulo?: ReactNode;
  children?: ReactNode;
  accion?: ReactNode;
  className?: string;
}) {
  const Icono = ICONOS[tipo];
  return (
    <div role={tipo === 'error' || tipo === 'advertencia' ? 'alert' : 'status'} className={cn(avisoClase(tipo), 'flex items-start gap-3', className)}>
      <Icono size={18} aria-hidden="true" className={cn('mt-0.5 shrink-0', COLOR_ICONO[tipo])} />
      <div className="min-w-0 flex-1">
        {titulo && <p className="font-semibold">{titulo}</p>}
        {children && <div className={cn(titulo && 'mt-0.5')}>{children}</div>}
      </div>
      {accion && <div className="shrink-0">{accion}</div>}
    </div>
  );
}
