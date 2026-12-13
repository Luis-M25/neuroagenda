/** Normaliza un teléfono ecuatoriano al formato internacional que exige WhatsApp Cloud API. */
export function telefonoWhatsapp(valor?: string | null): string | null {
  const texto = valor?.trim().replace(/[\s().-]/g, '') ?? '';
  if (!/^(?:\+|00)?\d+$/.test(texto)) return null;
  const digitos = texto.replace(/^(?:\+|00)/, '');
  const esEcuatoriano = /^(?:9\d{8}|[2-7]\d{7})$/;
  if (digitos.startsWith('593')) return esEcuatoriano.test(digitos.slice(3)) ? `+${digitos}` : null;
  if (/^(?:\+|00)/.test(texto)) return /^[1-9]\d{7,14}$/.test(digitos) ? `+${digitos}` : null;
  const local = digitos.replace(/^0/, '');
  return esEcuatoriano.test(local) ? `+593${local}` : null;
}
