import { useState, useCallback, useEffect } from 'react';
import { pacientesApi } from '@/lib/api-client';

export function usePacienteSearch() {
  const [busquedaPaciente, setBusquedaPaciente] = useState('');
  const [pacientesResult, setPacientesResult] = useState<any[]>([]);
  const [searchingPaciente, setSearchingPaciente] = useState(false);
  useEffect(() => {
    const q = busquedaPaciente.trim();
    setPacientesResult([]);
    setSearchingPaciente(Boolean(q));
    if (!q) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await pacientesApi.getAll({ q }, { signal: controller.signal });
        if (!controller.signal.aborted) setPacientesResult(Array.isArray(res) ? res : []);
      } catch {
        if (!controller.signal.aborted) setPacientesResult([]);
      } finally {
        if (!controller.signal.aborted) setSearchingPaciente(false);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [busquedaPaciente]);

  const selectPaciente = useCallback((p: any, setWizard: (w: any) => void, setWizardStep: (s: number) => void, setWizardErrors: (e: any) => void) => {
    setWizard((prev: any) => ({
      ...prev,
      pacienteId: p.id,
      pacienteNombre: `${p.nombres} ${p.apellidos}`,
      pacienteIdentificacion: p.numeroIdentificacion,
    }));
    setWizardErrors({});
    setWizardStep(2);
  }, []);

  return {
    busquedaPaciente,
    setBusquedaPaciente,
    pacientesResult,
    setPacientesResult,
    searchingPaciente,
    setSearchingPaciente,
    selectPaciente,
  };
}
