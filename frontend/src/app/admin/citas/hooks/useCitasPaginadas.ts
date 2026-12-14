'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { citasApi } from '@/lib/api-client';
import type { Cita } from '@/types/api';

const LIMITE_PAGINA = 25;

export interface FiltrosCitas {
  fechaInicio: string;
  fechaFin: string;
  especialidad: string;
  especialistaId: string;
  estado: string;
  searchPaciente: string;
}

/** Carga las citas administrativas página a página y reinicia al cambiar los filtros. */
export function useCitasPaginadas(filtros: FiltrosCitas) {
  const { fechaInicio, fechaFin, especialidad, especialistaId, estado, searchPaciente } = filtros;
  const [citas, setCitas] = useState<Cita[]>([]);
  const [loading, setLoading] = useState(true);
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [totalCitas, setTotalCitas] = useState(0);
  const solicitud = useRef<AbortController | null>(null);

  const paramsFiltros = useCallback(() => {
    const params: Record<string, string> = {};
    if (fechaInicio) params.fechaInicio = fechaInicio;
    if (fechaFin) params.fechaFin = fechaFin;
    if (especialidad) params.especialidad = especialidad;
    if (especialistaId) params.especialistaId = especialistaId;
    if (estado) params.estado = estado;
    if (searchPaciente.trim()) params.searchPaciente = searchPaciente.trim();
    return params;
  }, [fechaInicio, fechaFin, especialidad, especialistaId, estado, searchPaciente]);

  const cargarPagina = useCallback((destino: number) => {
    solicitud.current?.abort();
    const controller = new AbortController();
    solicitud.current = controller;
    const filtros = { ...paramsFiltros(), limite: String(LIMITE_PAGINA) };
    const pedir = (numero: number) => citasApi.getPagina({ ...filtros, pagina: String(numero) }, controller.signal);
    return pedir(destino)
      .then(async (resultado) => {
        if (controller.signal.aborted) return;
        const res = resultado.pagina > resultado.totalPaginas ? await pedir(resultado.totalPaginas) : resultado;
        if (controller.signal.aborted) return;
        setCitas(res.data);
        setPagina(res.pagina);
        setTotalPaginas(res.totalPaginas);
        setTotalCitas(res.total);
      })
      .catch((e) => { if (!controller.signal.aborted) toast.error(e.message); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
  }, [paramsFiltros]);

  const loadCitas = useCallback(() => cargarPagina(pagina), [cargarPagina, pagina]);

  useEffect(() => {
    cargarPagina(1);
    return () => solicitud.current?.abort();
  }, [cargarPagina]);

  return { citas, loading, pagina, limite: LIMITE_PAGINA, totalPaginas, totalCitas, cargarPagina, loadCitas };
}
