import type { DatosCatalogoMedicamento, DatosMedicamento, MedicamentoCatalogo } from '@/lib/api/medicamentos-catalogo.api';

export const FORMAS_FARMACEUTICAS = [
  'Comprimidos', 'Cápsulas', 'Jarabe', 'Suspensión', 'Gotas', 'Solución oral', 'Inyectable (ampolla)',
  'Crema / Pomada', 'Gel', 'Colirio / Oftálmico', 'Inhalador / Aerosol', 'Óvulos / Supositorios',
  'Parche', 'Polvo para suspensión', 'Otro',
];

export const VIAS_ADMINISTRACION = [
  'Oral', 'Sublingual', 'Intravenosa (IV)', 'Intramuscular (IM)', 'Subcutánea (SC)', 'Tópica / Cutánea',
  'Oftálmica', 'Ótica', 'Nasal', 'Inhalatoria', 'Rectal', 'Vaginal',
];

export interface CampoMedicamento {
  campo: keyof DatosMedicamento;
  etiqueta: string;
  max: number;
  opciones?: string[];
  placeholder?: string;
  ayuda?: string;
}

export const CAMPOS_MEDICAMENTO: CampoMedicamento[] = [
  { campo: 'medicamento', etiqueta: 'Medicamento (DCI)', max: 100, placeholder: 'Ej.: Amoxicilina' },
  { campo: 'presentacion', etiqueta: 'Presentación', max: 100, placeholder: 'Ej.: Caja con 30 comprimidos o frasco de 100 ml' },
  {
    campo: 'formaFarmaceutica', etiqueta: 'Forma farmacéutica', max: 80,
    opciones: FORMAS_FARMACEUTICAS,
  },
  {
    campo: 'concentracion', etiqueta: 'Concentración', max: 80,
    placeholder: 'Ej.: 500 mg, 10 mg/ml o 250 mg/5 ml',
    ayuda: 'Unidades habituales: mg, g, mcg, ml, UI, %, mg/ml.',
  },
  { campo: 'via', etiqueta: 'Vía de administración', max: 80, opciones: VIAS_ADMINISTRACION },
  { campo: 'cantidad', etiqueta: 'Cantidad en números', max: 40, placeholder: 'Ej.: 30' },
  { campo: 'cantidadLetras', etiqueta: 'Cantidad en letras', max: 100, placeholder: 'Ej.: treinta' },
  { campo: 'dosis', etiqueta: 'Dosis / posología', max: 120, placeholder: 'Ej.: 1 tableta o 5 ml' },
  { campo: 'frecuencia', etiqueta: 'Frecuencia', max: 120, placeholder: 'Ej.: Cada 12 horas' },
  { campo: 'duracion', etiqueta: 'Duración', max: 120, placeholder: 'Ej.: 7 días' },
  { campo: 'indicaciones', etiqueta: 'Indicaciones del medicamento', max: 500 },
];

type CampoCatalogo = Omit<CampoMedicamento, 'campo'> & { campo: keyof DatosCatalogoMedicamento };

const CAMPOS_DE_CATALOGO: Array<keyof DatosCatalogoMedicamento> = [
  'medicamento', 'formaFarmaceutica', 'concentracion', 'via', 'cantidad',
];

export const CAMPOS_CATALOGO: CampoCatalogo[] = CAMPOS_MEDICAMENTO
  .filter(({ campo }) => CAMPOS_DE_CATALOGO.includes(campo as keyof DatosCatalogoMedicamento))
  .map((campo) => campo.campo === 'cantidad'
    ? { ...campo, campo: 'cantidad', max: 16 }
    : campo as CampoCatalogo);

export const LIMITE_MEDICAMENTO = Object.fromEntries(CAMPOS_MEDICAMENTO.map(({ campo, max }) => [campo, max]));

export const MEDICAMENTO_VACIO: DatosMedicamento = {
  medicamento: '', presentacion: '', formaFarmaceutica: 'Comprimidos', concentracion: '', via: 'Oral',
  cantidad: '', cantidadLetras: '', dosis: '', frecuencia: '', duracion: '', indicaciones: '',
};

export const CATALOGO_VACIO: DatosCatalogoMedicamento = {
  medicamento: '', formaFarmaceutica: 'Comprimidos', concentracion: '', via: 'Oral', cantidad: '',
};

const camposObligatoriosReceta = [
  ['medicamento', 'nombre'], ['formaFarmaceutica', 'forma farmacéutica'],
  ['concentracion', 'concentración'], ['via', 'vía de administración'],
  ['cantidad', 'cantidad en números'], ['cantidadLetras', 'cantidad en letras'],
  ['dosis', 'dosis'], ['frecuencia', 'frecuencia'], ['duracion', 'duración'],
] as const;

export function faltantesMedicamento(item: DatosMedicamento) {
  return camposObligatoriosReceta.flatMap(([campo, etiqueta]) => item[campo].trim() ? [] : [etiqueta]);
}

export function datosCatalogo({ medicamento, formaFarmaceutica, concentracion, via, cantidad }: MedicamentoCatalogo): DatosCatalogoMedicamento {
  return { medicamento, formaFarmaceutica, concentracion, via, cantidad: cantidad ?? '' };
}

/** El catálogo guarda solo datos del medicamento: la posología se escribe en cada receta. */
export function datosParaReceta(item: MedicamentoCatalogo): DatosMedicamento {
  const { medicamento, formaFarmaceutica, concentracion, via } = item;
  return { ...MEDICAMENTO_VACIO, medicamento, formaFarmaceutica, concentracion, via };
}

export function nombreMedicamento(item: Pick<DatosCatalogoMedicamento, 'medicamento' | 'formaFarmaceutica' | 'concentracion' | 'via'>) {
  return [item.medicamento, item.concentracion, item.formaFarmaceutica, item.via].filter(Boolean).join(' — ');
}
