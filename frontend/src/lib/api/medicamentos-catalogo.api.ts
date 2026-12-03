import { apiClient } from './client';

export interface DatosMedicamento {
  medicamento: string;
  presentacion: string;
  formaFarmaceutica: string;
  concentracion: string;
  via: string;
  cantidad: string;
  cantidadLetras: string;
  dosis: string;
  frecuencia: string;
  duracion: string;
  indicaciones: string;
}

export type DatosCatalogoMedicamento = Pick<
  DatosMedicamento,
  'medicamento' | 'formaFarmaceutica' | 'concentracion' | 'via' | 'cantidad'
>;

export interface MedicamentoCatalogo extends Omit<DatosCatalogoMedicamento, 'cantidad'> {
  id: string;
  activo: boolean;
  cantidad: string | null;
  cantidadLetras: string;
  version: string;
}

export interface CatalogoEspecialista {
  items: MedicamentoCatalogo[];
}

const base = '/hce/medicamentos';

export const medicamentosCatalogoApi = {
  propios: () => apiClient<CatalogoEspecialista>(`${base}/mi-catalogo`),
  listar: () => apiClient<MedicamentoCatalogo[]>(base),
  guardar: (datos: DatosCatalogoMedicamento, id?: string) =>
    apiClient<MedicamentoCatalogo>(id ? `${base}/${id}` : base, {
      method: id ? 'PUT' : 'POST', body: JSON.stringify(datos),
    }),
  estado: (id: string, activo: boolean) =>
    apiClient<MedicamentoCatalogo>(`${base}/${id}/estado`, {
      method: 'PATCH', body: JSON.stringify({ activo }),
    }),
};
