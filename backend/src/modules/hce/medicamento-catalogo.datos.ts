import { BadRequestException } from '@nestjs/common';
import { numeroALetras } from '../../common/utils/numero-a-letras';

export const medicamentoSelect = {
  id: true, medicamento: true, formaFarmaceutica: true, concentracion: true, via: true,
  cantidad: true, activo: true, updatedAt: true,
} as const;

export function normalizarCantidad(valor: string): string {
  const cantidad = valor.trim().replace(',', '.');
  if (!/^\d{1,9}(?:\.\d{1,6})?$/.test(cantidad) || Number(cantidad) <= 0) {
    throw new BadRequestException('Ingrese una cantidad numérica mayor que cero');
  }
  return cantidad;
}

export function claveMedicamento(data: {
  medicamento: string; formaFarmaceutica: string; concentracion: string; via: string; cantidad: string | null;
}) {
  const campos = [data.medicamento, data.formaFarmaceutica, data.concentracion, data.via]
    .map((valor) => valor.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' '));
  const [entera, decimal] = (data.cantidad ?? '').split('.');
  const fraccion = decimal?.replace(/0+$/, '');
  return JSON.stringify([...campos, entera.replace(/^0+(?=\d)/, '') + (fraccion ? `.${fraccion}` : '')]);
}

export function datosPublicosMedicamento<T extends { cantidad: string | null; updatedAt: Date }>({ updatedAt, ...item }: T) {
  return { ...item, cantidadLetras: numeroALetras(item.cantidad), version: updatedAt.toISOString() };
}
