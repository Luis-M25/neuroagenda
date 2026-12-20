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
export const estadoDiagnosticoLabel = (valor: string) => ({ DEFINITIVO: 'Confirmado', PRESUNTIVO: 'Presuntivo' }[valor] ?? valor);
export const firmaLabel = (valor: string) => valor === 'FIRMADA' ? 'Firmada' : 'Sin firmar';
export const claveDiagnostico = ({ sistema, codigo, variante }: OpcionDiagnostico) => JSON.stringify([sistema, codigo, variante]);
export const etiquetaDiagnostico = (opcion: OpcionDiagnostico) => `${sistemaLabel(opcion.sistema)} · ${opcion.codigo} — ${opcion.nombre}`;
export const normalizarTexto = (texto: string) => texto.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const fechaDia = (fecha: string) => formatFechaEc(`${fecha}T12:00:00Z`);
export const gruposEdad = [
  { id: '0-5', nombre: 'Primera infancia' }, { id: '6-11', nombre: 'Niñez' }, { id: '12-17', nombre: 'Adolescencia' },
  { id: '18-29', nombre: 'Adultos jóvenes' }, { id: '30-59', nombre: 'Adultos' }, { id: '60+', nombre: 'Adultos mayores' },
  { id: 'sin-dato', nombre: 'Sin información' },
] as const;
export const edadLabel = (id: string) => gruposEdad.find((grupo) => grupo.id === id)?.nombre ?? id;

export const superficie = 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900';
export const secundario = 'text-slate-600 dark:text-slate-300';
export const campoAnalitica = `w-full rounded-md border px-3 py-1.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary-500 ${superficie}`;
