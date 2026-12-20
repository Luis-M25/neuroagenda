import { useState, useCallback } from 'react';
import { pacientesApi } from '@/lib/api-client';
import { useCarga } from '@/hooks/useCarga';
import { nombreVisible } from '@/lib/nombres-persona';

export function usePacienteSearch() {
  const [busquedaPaciente, setBusquedaPaciente] = useState('');
  const q = busquedaPaciente.trim();
  // Cada búsqueda empieza sin resultados; un fallo también los deja vacíos.
  const { datos, cargando: searchingPaciente } = useCarga(q || null,
    (signal) => pacientesApi.getAll({ q }, { signal }), { retraso: 300 });
  const pacientesResult: any[] = Array.isArray(datos) ? datos : [];

  const selectPaciente = useCallback((p: any, setWizard: (w: any) => void, setWizardStep: (s: number) => void, setWizardErrors: (e: any) => void) => {
    setWizard((prev: any) => ({
      ...prev,
      pacienteId: p.id,
      pacienteNombre: nombreVisible(p),
      pacienteIdentificacion: p.numeroIdentificacion,
    }));
    setWizardErrors({});
    setWizardStep(2);
  }, []);

  return {
    busquedaPaciente,
    setBusquedaPaciente,
    pacientesResult,
    searchingPaciente,
    selectPaciente,
  };
}
