import type { ChangeEventHandler } from 'react';
import { TextoInput } from '@/components/forms/CampoConContador';
import { cn } from '@/lib/utils';
import type { EstadoIdentificacion } from '../use-validar-identificacion';

interface Props {
  tipo: string;
  numero: string;
  validacion: EstadoIdentificacion;
  mostrarRequerido: boolean;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onReintentar: () => void;
}

export function CampoIdentificacionEspecialista({ tipo, numero, validacion, mostrarRequerido, onChange, onReintentar }: Props) {
  const esCedula = tipo === 'CEDULA';
  const id = 'identificacion-nuevo-especialista';
  const error = validacion.estado === 'invalida' || validacion.estado === 'rechazada'
    || (validacion.estado === 'vacia' && mostrarRequerido);
  let mensaje = '';
  if ('mensaje' in validacion) mensaje = validacion.mensaje;
  else if (validacion.estado === 'consultando') mensaje = 'Verificando identificación…';
  else if (validacion.estado === 'disponible') mensaje = 'Identificación disponible.';
  else if (error) mensaje = 'El número de identificación es obligatorio.';

  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium mb-1 block">
        {esCedula ? 'Número de cédula' : 'Número de pasaporte'} <span aria-hidden="true" className="text-danger-500">*</span>
      </label>
      <TextoInput
        id={id}
        name="numeroIdentificacion"
        value={numero}
        onChange={onChange}
        inputMode={esCedula ? 'numeric' : 'text'}
        required
        aria-invalid={error || undefined}
        aria-describedby={`${id}-estado`}
        className={cn('w-full border rounded-lg px-3 py-2', error && 'border-danger-500 bg-danger-50')}
      />
      <p id={`${id}-estado`} role="status" className={cn('mt-1 text-xs', error ? 'text-danger-700' : 'text-neutral-600')}>
        {mensaje}
      </p>
      {validacion.estado === 'error' && (
        <button type="button" className="text-sm underline text-primary-700" onClick={onReintentar}>
          Volver a verificar la identificación
        </button>
      )}
    </div>
  );
}
