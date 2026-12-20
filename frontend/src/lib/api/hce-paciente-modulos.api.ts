import { apiClient } from './client';
import type {
  ActividadFuncional,
  ActividadFuncionalNino,
  AddAntecedenteData,
  OcupacionEscolaridadNino,
  SaveActividadFuncionalData,
  SaveOcupacionEscolaridadNinoData,
} from '@/types/historia-clinica';

export const hcePacienteModulosApi = {
  getActividadFuncional: (pacienteId: string) =>
    apiClient<ActividadFuncional | null>(`/hce/paciente/${pacienteId}/actividad-funcional`),
  saveActividadFuncional: (pacienteId: string, data: SaveActividadFuncionalData) =>
    apiClient<ActividadFuncional | null>(`/hce/paciente/${pacienteId}/actividad-funcional`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getActividadFuncionalNino: (pacienteId: string) =>
    apiClient<ActividadFuncionalNino | null>(`/hce/paciente/${pacienteId}/actividad-funcional-nino`),
  saveActividadFuncionalNino: (pacienteId: string, data: SaveActividadFuncionalData) =>
    apiClient<ActividadFuncionalNino | null>(`/hce/paciente/${pacienteId}/actividad-funcional-nino`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  getOcupacionEscolaridadNino: (pacienteId: string) =>
    apiClient<OcupacionEscolaridadNino | null>(`/hce/paciente/${pacienteId}/ocupacion-escolaridad-nino`),
  saveOcupacionEscolaridadNino: (pacienteId: string, data: SaveOcupacionEscolaridadNinoData) =>
    apiClient<OcupacionEscolaridadNino | null>(`/hce/paciente/${pacienteId}/ocupacion-escolaridad-nino`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  addAntecedente: (pacienteId: string, data: AddAntecedenteData) =>
    apiClient<unknown>(`/hce/paciente/${pacienteId}/antecedentes`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};
