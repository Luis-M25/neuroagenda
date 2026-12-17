import { useId } from 'react';
import { TextoInput } from '@/components/forms/CampoConContador';
import { CONFIRMACION_SIN_CORREO } from '../hooks/useAppointmentWizard';
import type { WizardState } from '../hooks/useAppointmentWizard';

type CamposConfirmacion = 'notificarWhatsapp' | 'notificarCorreo' | 'correoConfirmacion' | 'guardarCorreoPaciente';

interface ConfirmacionCitaFieldsProps {
  wizard: Pick<WizardState, CamposConfirmacion>;
  /** Correo guardado en el registro del paciente, si lo tiene. */
  correoPaciente?: string | null;
  onCambiar: (cambio: Partial<Pick<WizardState, CamposConfirmacion>>) => void;
  error?: string;
  disabled: boolean;
}

const CASILLA = 'h-4 w-4 rounded border-neutral-300 text-primary-600';

export function ConfirmacionCitaFields({ wizard, correoPaciente, onCambiar, error, disabled }: ConfirmacionCitaFieldsProps) {
  const correoId = useId();
  const ayudaId = `${correoId}-ayuda`;
  const tieneCorreo = Boolean(correoPaciente);
  const escribiendoCorreo = !tieneCorreo && wizard.notificarCorreo;

  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="mb-2 text-sm font-medium text-neutral-700">Confirmación al paciente</legend>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={wizard.notificarWhatsapp} className={CASILLA}
          onChange={(event) => onCambiar({ notificarWhatsapp: event.target.checked })} />
        Notificar por WhatsApp
      </label>

      {tieneCorreo ? (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={wizard.notificarCorreo} className={CASILLA}
            onChange={(event) => onCambiar({ notificarCorreo: event.target.checked, correoConfirmacion: event.target.checked ? correoPaciente ?? '' : '' })} />
          <span>Notificar por correo <span className="text-neutral-600">({correoPaciente})</span></span>
        </label>
      ) : (
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-sm text-neutral-500">
            <input type="checkbox" checked={escribiendoCorreo} disabled className={CASILLA} />
            Notificar por correo
            {!escribiendoCorreo && <span>· el paciente no tiene correo registrado</span>}
          </label>
          {escribiendoCorreo ? (
            <>
              <label htmlFor={correoId} className="block text-sm font-medium text-neutral-700">Correo del paciente</label>
              <TextoInput
                id={correoId} type="email" maxLength={254} autoComplete="off" autoFocus
                value={wizard.correoConfirmacion} onChange={(event) => onCambiar({ correoConfirmacion: event.target.value })}
                aria-invalid={Boolean(error)} aria-describedby={ayudaId}
                className="w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500"
              />
              <p id={ayudaId} className={error ? 'text-xs text-danger-700' : 'text-xs text-neutral-600'} aria-live="polite">
                {error || 'Verifique el correo con el paciente. Se usa para confirmar estas citas.'}
              </p>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={wizard.guardarCorreoPaciente} className={CASILLA}
                  onChange={(event) => onCambiar({ guardarCorreoPaciente: event.target.checked })} />
                Guardar este correo en el registro del paciente
              </label>
              <button type="button" onClick={() => onCambiar(CONFIRMACION_SIN_CORREO)} className="text-sm text-primary-800 hover:underline">
                No enviar correo
              </button>
            </>
          ) : (
            <button type="button" onClick={() => onCambiar({ notificarCorreo: true })} className="text-sm text-primary-800 hover:underline">
              Agregar correo
            </button>
          )}
        </div>
      )}
      {tieneCorreo && error && <p role="alert" className="text-xs text-danger-700">{error}</p>}
    </fieldset>
  );
}
