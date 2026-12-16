import type { OpcionDiagnostico } from '@/types/diagnosticos-analitica';
import { formatFechaEc } from './reportes.utils';

export const numero = new Intl.NumberFormat('es-EC', { maximumFractionDigits: 1 });
const porcentaje = new Intl.NumberFormat('es-EC', { style: 'percent', maximumFractionDigits: 1 });
export const proporcion = (parte: number, total: number) => total > 0 ? parte / total : 0;
export const porCiento = (parte: number, total: number) => porcentaje.format(proporcion(parte, total));
export function conteoSobreTotal(parte: number, total: number, unidad: 'pacientes' | 'registros') {
  const etiqueta = total === 1 ? (unidad === 'pacientes' ? 'paciente' : 'registro') : unidad;
  return `${numero.format(parte)} de ${numero.format(total)} ${etiqueta} (${porCiento(parte, total)})`;
}
export const sistemaLabel = (valor: string) => ({ CIE10: 'CIE-10', DSM5: 'DSM-5' }[valor] ?? valor);
export const estadoDiagnosticoLabel = (valor: string) => ({ DEFINITIVO: 'Definitivo', PRESUNTIVO: 'Presuntivo' }[valor] ?? valor);
export const firmaLabel = (valor: string) => valor === 'FIRMADA' ? 'Firmada' : 'Sin firmar';
export const claveDiagnostico = ({ sistema, codigo, variante }: OpcionDiagnostico) => JSON.stringify([sistema, codigo, variante]);
export const etiquetaDiagnostico = (opcion: OpcionDiagnostico) => `${sistemaLabel(opcion.sistema)} · ${opcion.codigo} — ${opcion.nombre}`;
export const normalizarTexto = (texto: string) => texto.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const fechaDia = (fecha: string) => formatFechaEc(`${fecha}T12:00:00Z`);
export const gruposEdad = [
  { id: '0-5', nombre: '0 a 5 años' }, { id: '6-11', nombre: '6 a 11 años' }, { id: '12-17', nombre: '12 a 17 años' },
  { id: '18-29', nombre: '18 a 29 años' }, { id: '30-59', nombre: '30 a 59 años' }, { id: '60+', nombre: '60 años o más' },
  { id: 'sin-dato', nombre: 'Sin información' },
] as const;
export const edadLabel = (id: string) => gruposEdad.find((grupo) => grupo.id === id)?.nombre ?? id;
/** Géneros que admite la ficha del paciente: siempre se muestran, aunque tengan 0 pacientes. */
export const GENEROS = ['MASCULINO', 'FEMENINO', 'OTRO'] as const;
export function completarGeneros<T extends { nombre: string; pacientes: number }>(filas: T[]): Array<{ nombre: string; pacientes: number }> {
  const extra = filas.filter(({ nombre }) => !(GENEROS as readonly string[]).includes(nombre));
  return [...GENEROS.map((nombre) => ({ nombre, pacientes: filas.find((fila) => fila.nombre === nombre)?.pacientes ?? 0 })), ...extra];
}
/** FEMENINO → Femenino (el backend guarda el género en mayúsculas). */
export const generoLabel = (valor: string) => valor.charAt(0).toLocaleUpperCase('es-EC') + valor.slice(1).toLocaleLowerCase('es-EC');

export const superficie = 'border-neutral-200 bg-white dark:border-neutral-700 dark:bg-neutral-900';
export const secundario = 'text-neutral-600 dark:text-neutral-300';
export const campoAnalitica = `h-10 w-full rounded-lg border px-3 text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-primary-500 ${superficie}`;
