import { useId } from 'react';
import { TextoInput } from '@/components/forms/CampoConContador';
import type { WizardState } from '../hooks/useAppointmentWizard';

interface ConfirmacionCitaFieldsProps {
  wizard: Pick<WizardState, 'notificarWhatsapp' | 'correoConfirmacion'>;
  onCambiar: (cambio: Partial<Pick<WizardState, 'notificarWhatsapp' | 'correoConfirmacion'>>) => void;
  error?: string;
  disabled: boolean;
}

export function ConfirmacionCitaFields({ wizard, onCambiar, error, disabled }: ConfirmacionCitaFieldsProps) {
  const correoId = useId();
  const ayudaId = `${correoId}-ayuda`;
  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="mb-2 text-sm font-medium text-neutral-700">Confirmación al paciente</legend>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={wizard.notificarWhatsapp}
          onChange={(event) => onCambiar({ notificarWhatsapp: event.target.checked })}
          className="h-4 w-4 rounded border-neutral-300 text-primary-600"
        />
        Notificar por WhatsApp
      </label>
      <label htmlFor={correoId} className="block text-sm font-medium text-neutral-700">
        Correo para la confirmación (opcional)
      </label>
      <TextoInput
        id={correoId} type="email" maxLength={254} autoComplete="off"
        value={wizard.correoConfirmacion} onChange={(event) => onCambiar({ correoConfirmacion: event.target.value })}
        aria-invalid={Boolean(error)} aria-describedby={ayudaId}
        className="w-full rounded-lg border px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500"
      />
      <p id={ayudaId} className={error ? 'text-xs text-danger-700' : 'text-xs text-neutral-600'} aria-live="polite">
        {error || 'Verifique el correo con el paciente. Se usa solo para confirmar estas citas.'}
      </p>
    </fieldset>
  );
}
