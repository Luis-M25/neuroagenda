import { apiClient } from './client';

export interface ModuloPlantillaHce {
  modulo: string;
  label: string;
  habilitado: boolean;
  orden: number;
  obligatorio?: boolean;
  momento?: 'SIEMPRE' | 'PRIMERA_VEZ' | 'SUBSECUENTE';
}

const ruta = '/hce/admin/plantilla-modulos';

export const plantillaModulosHceApi = {
  consultar: () => apiClient<ModuloPlantillaHce[]>(ruta),
  guardar: (modulos: string[]) => apiClient<ModuloPlantillaHce[]>(ruta, {
    method: 'PUT', body: JSON.stringify({ modulos }),
  }),
};
