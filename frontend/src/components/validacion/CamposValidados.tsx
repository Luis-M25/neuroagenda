import { useId, type ChangeEvent, type ReactNode } from 'react';
import { Check, Circle } from 'lucide-react';
import { TextoInput } from '@/components/forms/CampoConContador';
import { PasswordStrengthBar } from '@/components/shared/FormField';
import { cn } from '@/lib/utils';
import { errorIdentificacion, evaluarIdentificacion, REQUISITOS_PASSWORD } from './reglas-validacion';

export interface PropsCampo {
  name: string;
  value: string;
  error: string;
  tocado: boolean;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onBlur: () => void;
}

interface PropsBase extends PropsCampo {
  label: string;
  type?: string;
  obligatorio?: boolean;
  inputMode?: 'numeric' | 'text';
  autoComplete?: string;
  autoFocus?: boolean;
  disabled?: boolean;
  maxLength?: number;
  inputClassName?: string;
  /** Botones junto al campo (mostrar, regenerar…). */
  accion?: ReactNode;
  /** Si se muestra el error. Por defecto, cuando el campo ya se tocó. */
  mostrarError?: boolean;
  /** Ayuda o confirmación bajo el campo; se anuncia a los lectores de pantalla. */
  estado?: string;
  exito?: boolean;
  children?: ReactNode;
}

export function CampoValidado({
  label, error, tocado, obligatorio = true, mostrarError = tocado && !!error, estado, exito,
  inputClassName, accion, children, ...input
}: PropsBase) {
  const id = useId();
  const idError = `${id}-error`;
  const idEstado = `${id}-estado`;
  const idExtra = `${id}-extra`;
  const descritoPor = [mostrarError && idError, estado !== undefined && idEstado, children && idExtra]
    .filter(Boolean).join(' ') || undefined;

  return (
    <div>
      <label htmlFor={id} className={cn('block text-sm font-medium mb-1', mostrarError ? 'text-danger-700' : 'text-neutral-700')}>
        {label} {obligatorio && <span aria-hidden="true" className="text-danger-600">*</span>}
      </label>
      <div className="flex items-stretch gap-2">
        <div className="min-w-0 flex-1">
          <TextoInput
            {...input}
            id={id}
            required={obligatorio}
            aria-invalid={mostrarError || undefined}
            aria-describedby={descritoPor}
            className={cn('w-full border rounded-lg px-3 py-2', mostrarError && 'border-danger-400 bg-danger-50', exito && 'border-success-500', inputClassName)}
          />
        </div>
        {accion}
      </div>
      {mostrarError && <p id={idError} role="alert" className="text-xs text-danger-600 mt-1">{error}</p>}
      {estado !== undefined && (
        <p id={idEstado} role="status" className={cn('text-xs mt-1', exito ? 'text-success-700' : 'text-neutral-600')}>{estado}</p>
      )}
      {children && <div id={idExtra}>{children}</div>}
    </div>
  );
}

type PropsIdentificacion = Omit<PropsCampo, 'error'> & {
  tipo: string;
  label: string;
  maxLength?: number;
  /** Error ajeno al formato, como un duplicado o un rechazo del servidor. */
  errorExterno?: string;
  consultando?: boolean;
};

/** Cédula o pasaporte: el formato se juzga en cada render, así que también al cambiar de tipo. */
export function CampoIdentificacionValidada({ tipo, errorExterno = '', consultando = false, ...campo }: PropsIdentificacion) {
  const esCedula = tipo === 'CEDULA';
  const { estado } = evaluarIdentificacion(tipo, campo.value);
  const formato = estado === 'valida' ? '' : errorIdentificacion(tipo, campo.value);
  const error = estado === 'invalida' || (campo.tocado && formato) ? formato : errorExterno;
  const exito = estado === 'valida' && !error && !consultando;

  let ayuda = '';
  if (consultando) ayuda = 'Verificando identificación…';
  else if (exito) ayuda = esCedula ? 'Cédula válida.' : 'Formato de pasaporte válido.';
  else if (estado === 'incompleta' && !campo.tocado) {
    ayuda = esCedula ? `${campo.value.trim().length} de 10 dígitos.` : 'Mínimo 6 caracteres.';
  }

  return (
    <CampoValidado
      {...campo}
      error={error}
      mostrarError={!!error}
      inputMode={esCedula ? 'numeric' : 'text'}
      estado={ayuda}
      exito={exito}
    />
  );
}

type PropsPassword = PropsCampo & {
  label?: string;
  type?: 'password' | 'text';
  autoFocus?: boolean;
  disabled?: boolean;
  inputClassName?: string;
  accion?: ReactNode;
};

export function CampoPasswordValidada({ label = 'Contraseña', type = 'password', ...campo }: PropsPassword) {
  const { value } = campo;
  const cumplidos = REQUISITOS_PASSWORD.filter((requisito) => requisito.cumple(value)).length;
  const valida = !campo.error;
  // Antes de los 8 caracteres basta con la lista; a partir de ahí lo que falta ya es un error.
  const mostrarError = !valida && (campo.tocado || value.length >= 8);

  return (
    <CampoValidado
      {...campo}
      label={label}
      type={type}
      autoComplete="new-password"
      mostrarError={mostrarError}
      estado={valida ? 'La contraseña cumple los requisitos.' : ''}
      exito={valida}
    >
      {value && <PasswordStrengthBar score={cumplidos} label={`${cumplidos} de ${REQUISITOS_PASSWORD.length} requisitos`} />}
      <ul aria-label="Requisitos de la contraseña" className="mt-2 flex flex-col gap-1">
        {REQUISITOS_PASSWORD.map(({ texto, cumple }) => {
          const ok = cumple(value);
          return (
            <li key={texto} className={cn('flex items-center gap-1.5 text-xs', ok ? 'text-success-700' : 'text-neutral-600')}>
              {ok ? <Check size={12} aria-hidden="true" /> : <Circle size={12} aria-hidden="true" />}
              <span>{texto}</span>
              <span className="sr-only">: {ok ? 'cumplido' : 'pendiente'}</span>
            </li>
          );
        })}
      </ul>
    </CampoValidado>
  );
}
