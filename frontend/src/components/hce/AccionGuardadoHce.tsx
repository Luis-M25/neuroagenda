import { Pencil, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { useGuardadoHce } from './useGuardadoHce';

export function AccionGuardadoHce({ control, editable, guardar, etiqueta, accionEditar = 'Editar' }: {
  control: ReturnType<ReturnType<typeof useGuardadoHce>['control']>;
  editable: boolean;
  guardar: () => void;
  etiqueta?: string;
  accionEditar?: string;
}) {
  if (!editable) return null;
  return (
    <div>
      <Button type="button" variant={control.lectura ? 'outline' : 'primary'}
        icon={control.lectura ? <Pencil size={14} /> : <Save size={14} />}
        onClick={control.lectura ? control.editar : guardar}
        disabled={control.bloqueado} loading={control.ocupado}>
        {control.lectura ? accionEditar : 'Guardar'}{etiqueta ? ` ${etiqueta}` : ''}
      </Button>
    </div>
  );
}
