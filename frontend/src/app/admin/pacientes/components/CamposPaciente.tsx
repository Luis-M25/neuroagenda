import { useId, type ChangeEventHandler } from 'react';
import { AlertCircle } from 'lucide-react';
import { TextoInput } from '@/components/forms/CampoConContador';
import { cn } from '@/lib/utils';

export function FieldErrorIcon() {
  return (
    <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
      <AlertCircle aria-hidden="true" className="h-5 w-5 text-danger-700" />
    </div>
  );
}

type DatosCampo = { label: string; required?: boolean; name: string; value: string };

export function FieldInput({ type = 'text', label, required, name, value, onChange, onBlur, error, touched }: DatosCampo & {
  type?: string;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onBlur?: () => void;
  error?: string;
  touched?: boolean;
}) {
  const id = useId();
  const mensaje = touched ? error : undefined;
  return (
    <div>
      <label htmlFor={id} className={cn('block text-sm font-medium text-neutral-700 mb-1', mensaje && 'text-danger-700')}>
        {label} {required && <span aria-hidden="true" className="text-danger-700">*</span>}
      </label>
      <div className="relative">
        <TextoInput id={id} type={type} name={name} value={value ?? ''} onChange={onChange} onBlur={onBlur}
          required={required} aria-invalid={!!mensaje} aria-describedby={mensaje ? `${id}-error` : undefined}
          className={cn('w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-500', mensaje && 'border-danger-400 bg-danger-50 pr-10')} />
        {mensaje && <FieldErrorIcon />}
      </div>
      {mensaje && <p id={`${id}-error`} role="alert" className="text-xs text-danger-700 mt-1">{mensaje}</p>}
    </div>
  );
}

export function FieldSelect({ label, required, name, value, onChange, options }: DatosCampo & {
  onChange: ChangeEventHandler<HTMLSelectElement>;
  options: { value: string; label: string }[];
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-neutral-700 mb-1">
        {label} {required && <span aria-hidden="true" className="text-danger-700">*</span>}
      </label>
      <select id={id} name={name} value={value} onChange={onChange} required={required}
        className="w-full border rounded-lg px-3 py-2 focus:ring-2 focus:ring-primary-500">
        {options.map((opcion) => <option key={opcion.value} value={opcion.value}>{opcion.label}</option>)}
      </select>
    </div>
  );
}
