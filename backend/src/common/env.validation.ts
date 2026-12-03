import { Logger } from '@nestjs/common';

const logger = new Logger('EnvValidation');

const REQUIRED_ENV = ['JWT_SECRET', 'JWT_REFRESH_SECRET'];

const WARN_MISSING = [
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'WHATSAPP_ACCESS_TOKEN',
  'WHATSAPP_PHONE_NUMBER_ID',
  'WHATSAPP_VERIFY_TOKEN',
  'FRONTEND_URL',
  'DATABASE_URL',
];

export function validateRequiredEnv(): void {
  const missing = REQUIRED_ENV.filter((key) => !process.env[key]?.trim());
  if (missing.length > 0) {
    throw new Error(`Variables de entorno requeridas faltantes: ${missing.join(', ')}.`);
  }
  if (process.env.NODE_ENV === 'production') {
    const [jwt, refresh] = REQUIRED_ENV.map((key) => process.env[key]!.trim());
    if ([jwt, refresh].some((secret) => secret.length < 32 || secret.startsWith('change-me-')) || jwt === refresh) {
      throw new Error('JWT_SECRET y JWT_REFRESH_SECRET deben ser distintos, sin valores de ejemplo y de al menos 32 caracteres.');
    }
    if (!process.env.FRONTEND_URL?.trim() && !process.env.SOCKET_CORS_ORIGIN?.trim()) {
      throw new Error('Configura FRONTEND_URL o SOCKET_CORS_ORIGIN para CORS en producción.');
    }
  }

  for (const key of ['FRONTEND_URL', 'SOCKET_CORS_ORIGIN']) {
    const value = process.env[key];
    if (!value) continue;
    let parsed: URL;
    try {
      parsed = new URL(value);
    } catch {
      throw new Error(`${key} debe ser un origen HTTP(S) válido.`);
    }
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.origin !== value) {
      throw new Error(`${key} debe ser un origen HTTP(S) sin ruta ni barra final.`);
    }
  }

  for (const key of WARN_MISSING) {
    if (!process.env[key]) {
      logger.warn(`Variable de entorno opcional no configurada: ${key}`);
    }
  }

  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
    logger.warn('JWT_SECRET es muy corto. Se recomienda al menos 32 caracteres.');
  }

  logger.log('Variables de entorno validadas correctamente');
}
