/** Normaliza un teléfono ecuatoriano al formato internacional que exige WhatsApp Cloud API. */
export function telefonoWhatsapp(valor?: string | null): string | null {
  const digitos = String(valor ?? '').replace(/\D/g, '');
  if (!digitos) return null;
  if (digitos.length === 10 && digitos.startsWith('0')) return `+593${digitos.slice(1)}`;
  if (digitos.length === 12 && digitos.startsWith('593')) return `+${digitos}`;
  if (digitos.length === 9) return `+593${digitos}`;
  return digitos.length > 10 ? `+${digitos}` : null;
}
