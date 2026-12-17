import { BACKEND_PASSWORD_MESSAGE, meetsBackendPasswordPolicy, validateEmail, validateIdentificacion } from '@/lib/validators';

export type DatosCuenta = {
  nombres: string;
  apellidos: string;
  tipoIdentificacion: string;
  numeroIdentificacion: string;
  email: string;
  password: string;
};

export type ErroresCuenta = Partial<Record<string, string>>;

export type EstadoIdentificacionCuenta =
  | { estado: 'vacia' }
  | { estado: 'incompleta' | 'invalida'; mensaje: string }
  | { estado: 'valida' };

const LARGO_CEDULA = 10;
const MINIMO_PASAPORTE = 6;

/**
 * «incompleta» significa que todavía no hay datos suficientes para juzgar el número:
 * mientras se escribe no se muestra como error.
 */
export function evaluarIdentificacion(tipo: string, numero: string): EstadoIdentificacionCuenta {
  const limpio = numero.trim();
  if (!limpio) return { estado: 'vacia' };
  const { valid, message } = validateIdentificacion(tipo, limpio);
  if (valid) return { estado: 'valida' };

  if (tipo === 'CEDULA' && /^\d+$/.test(limpio) && limpio.length < LARGO_CEDULA) {
    return { estado: 'incompleta', mensaje: message };
  }
  if (tipo === 'PASAPORTE' && /^[a-z0-9]+$/i.test(limpio) && limpio.length < MINIMO_PASAPORTE) {
    return { estado: 'incompleta', mensaje: message };
  }
  return { estado: 'invalida', mensaje: message };
}

/** Mismas condiciones que `meetsBackendPasswordPolicy`, una por una para mostrarlas. */
export const REQUISITOS_PASSWORD: ReadonlyArray<{ texto: string; cumple: (password: string) => boolean }> = [
  { texto: 'Al menos 8 caracteres', cumple: (p) => p.length >= 8 },
  { texto: 'Una letra mayúscula', cumple: (p) => /[A-Z]/.test(p) },
  { texto: 'Una letra minúscula', cumple: (p) => /[a-z]/.test(p) },
  { texto: 'Un número', cumple: (p) => /\d/.test(p) },
  { texto: 'Un carácter especial (!@#$%^&*(),.?":{}|<>_=+-)', cumple: (p) => /[!@#$%^&*(),.?":{}|<>?_=+-]/.test(p) },
];

export function errorPassword(password: string): string {
  if (!password) return 'La contraseña es obligatoria.';
  return meetsBackendPasswordPolicy(password) ? '' : BACKEND_PASSWORD_MESSAGE;
}

export function errorIdentificacion(tipo: string, numero: string): string {
  return validateIdentificacion(tipo, numero).message;
}

export function errorEmail(email: string): string {
  return validateEmail(email).message;
}

/** Deja solo los campos con error. */
export function soloErrores(errores: Record<string, string>): ErroresCuenta {
  return Object.fromEntries(Object.entries(errores).filter(([, mensaje]) => mensaje));
}
