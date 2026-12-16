'use client';

import React from 'react';
import { FormField } from '@/components/shared/FormField';
import { TextoInput } from '@/components/forms/CampoConContador';

interface FormInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label: string;
  error?: string;
  touched?: boolean;
  required?: boolean;
  helpText?: string;
  isValid?: boolean;
  wrapperClassName?: string;
}

/**
 * Componente de input reutilizable con etiqueta y manejo de errores.
 * Soporta todos los tipos de input (text, email, password, number, etc).
 *
 * @example
 * <FormInput
 *   label="Email"
 *   type="email"
 *   placeholder="tu@email.com"
 *   error={errors.email}
 *   touched={touched.email}
 *   required
 * />
 */
export const FormInput = React.forwardRef<HTMLInputElement, FormInputProps>(
  ({ label, error, touched, required, helpText, isValid, wrapperClassName, ...props }, ref) => {
    return (
      <FormField
        label={label}
        error={error}
        touched={touched}
        required={required}
        helpText={helpText}
        isValid={isValid}
        className={wrapperClassName}
      >
        <TextoInput
          ref={ref}
          className="w-full px-3 py-2 border border-neutral-300 rounded-lg bg-white text-neutral-900 placeholder-neutral-400 focus:outline-hidden focus:ring-2 focus:ring-primary-500 focus:border-transparent disabled:bg-neutral-100 disabled:text-neutral-500 disabled:cursor-not-allowed transition-all duration-200"
          {...props}
        />
      </FormField>
    );
  },
);

FormInput.displayName = 'FormInput';
