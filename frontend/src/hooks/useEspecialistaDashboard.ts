'use client';

import { useEffect, useMemo, useState } from 'react';
import { citasApi } from '@/lib/api-client';
import { CitasDashboardData, Cita } from '@/types/api';
import { todayStr, addDaysStr } from '@/lib/utils';

/**
 * Custom hook que maneja toda la lógica del dashboard de especialista.
 * Extrae y categoriza las citas por horario/estado.
 *
 * @param selectedDate - Fecha en formato YYYY-MM-DD
 * @returns Estado del dashboard, datos procesados y funciones de navegación
 */
export function useEspecialistaDashboard(selectedDate: string, fechaFin = selectedDate, revision = 0) {
  const [citas, setCitas] = useState<Cita[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let vigente = true;
    setLoading(true);
    setError(false);
    citasApi.getAll({ fechaInicio: selectedDate, fechaFin })
      .then((lista) => { if (vigente) setCitas(lista); })
      .catch(() => { if (vigente) setError(true); })
      .finally(() => { if (vigente) setLoading(false); });
    return () => { vigente = false; };
  }, [selectedDate, fechaFin, revision]);

  const data = useMemo<CitasDashboardData>(() => {
    if (!citas || citas.length === 0) {
      return {
        total: 0,
        pendientes: 0,
        confirmadas: 0,
        enEspera: 0,
        enAtencion: 0,
        atendidas: 0,
        noAsistio: 0,
        canceladas: 0,
        citas: [],
        anteriores: [],
        enCurso: [],
        proximas: [],
        esHoy: fechaFin === selectedDate && isToday(selectedDate),
      };
    }

    // Calcular si la fecha seleccionada es hoy
    const esHoy = fechaFin === selectedDate && isToday(selectedDate);

    // Calcular si es pasado/futuro
    const hoy = new Date();
    const hoySinHora = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    const [y, m, d] = selectedDate.split('-').map(Number);
    const fechaSinHora = new Date(y, m - 1, d);
    const esPasado = fechaSinHora.getTime() < hoySinHora.getTime();
    const esFuturo = fechaSinHora.getTime() > hoySinHora.getTime();

    // Hora actual en formato HH:mm
    const horaActual = `${String(hoy.getHours()).padStart(2, '0')}:${String(hoy.getMinutes()).padStart(2, '0')}`;

    // Categorizar citas
    let anteriores: Cita[] = [];
    let enCurso: Cita[] = [];
    let proximas: Cita[] = [];

    if (selectedDate === fechaFin && esPasado) {
      anteriores = citas;
    } else if (selectedDate === fechaFin && esFuturo) {
      proximas = citas;
    } else if (esHoy) {
      enCurso = citas.filter((c) => c.estado === 'EN_ATENCION');
      anteriores = citas.filter((c) => c.horaInicio < horaActual && c.estado !== 'EN_ATENCION');
      proximas = citas.filter((c) => c.horaInicio >= horaActual && c.estado !== 'EN_ATENCION');
    }

    return {
      total: citas.length,
      pendientes: citas.filter((c) => c.estado === 'PENDIENTE').length,
      confirmadas: citas.filter((c) => c.estado === 'CONFIRMADA').length,
      enEspera: citas.filter((c) => c.estado === 'EN_ESPERA').length,
      enAtencion: citas.filter((c) => c.estado === 'EN_ATENCION').length,
      atendidas: citas.filter((c) => c.estado === 'ATENDIDA').length,
      noAsistio: citas.filter((c) => c.estado === 'NO_ASISTIO').length,
      canceladas: citas.filter((c) => c.estado === 'CANCELADA').length,
      proxima: citas.find((c) => ['PENDIENTE', 'CONFIRMADA', 'EN_ATENCION'].includes(c.estado)),
      citas: citas.slice(0, 10),
      anteriores,
      enCurso,
      proximas,
      esHoy,
    };
  }, [citas, selectedDate, fechaFin]);

  return {
    data,
    loading,
    error,
    citasPeriodo: citas,
    // Funciones helper para navegación de fechas
    goToday: () => todayStr(),
    addDays: (dias: number) => addDaysStr(selectedDate, dias),
  };
}

/**
 * Verifica si una fecha (YYYY-MM-DD) es hoy
 */
function isToday(fechaStr: string): boolean {
  const hoy = new Date();
  const hoySinHora = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  const [y, m, d] = fechaStr.split('-').map(Number);
  const fechaSinHora = new Date(y, m - 1, d);
  return fechaSinHora.getTime() === hoySinHora.getTime();
}
