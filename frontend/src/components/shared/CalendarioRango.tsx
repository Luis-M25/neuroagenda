'use client';

import { useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { RangoDashboard } from './rango-fechas-dashboard';

const DIAS_CORTOS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];
const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];
const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function aIso(anio: number, mes: number, dia: number): string {
  return `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

function formatoCorto(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  if (!anio || !mes || !dia) return fecha;
  return `${dia} ${MESES_CORTOS[mes - 1]} ${anio}`;
}

function diffDias(a: string, b: string): number {
  const [ya, ma, da] = a.split('-').map(Number);
  const [yb, mb, db] = b.split('-').map(Number);
  return Math.round((Date.UTC(ya, ma - 1, da) - Date.UTC(yb, mb - 1, db)) / 86_400_000);
}

export function CalendarioRango({ rango, maxDias, onChange }: {
  rango: RangoDashboard;
  maxDias?: number;
  onChange: (nuevo: RangoDashboard) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [inicioTemp, setInicioTemp] = useState<string | null>(null);
  const [anioBase, mesBase] = rango.fechaFin.split('-').map(Number);
  const [vista, setVista] = useState({ anio: anioBase, mes: mesBase });

  const primerDiaSemana = (new Date(Date.UTC(vista.anio, vista.mes - 1, 1)).getUTCDay() + 6) % 7;
  const totalDias = new Date(Date.UTC(vista.anio, vista.mes, 0)).getUTCDate();

  function moverMes(delta: number) {
    const fecha = new Date(Date.UTC(vista.anio, vista.mes - 1 + delta, 1));
    setVista({ anio: fecha.getUTCFullYear(), mes: fecha.getUTCMonth() + 1 });
  }

  function seleccionarDia(fecha: string) {
    if (!inicioTemp) {
      setInicioTemp(fecha);
      return;
    }
    const nuevo = fecha < inicioTemp
      ? { fechaInicio: fecha, fechaFin: inicioTemp }
      : { fechaInicio: inicioTemp, fechaFin: fecha };
    setInicioTemp(null);
    setAbierto(false);
    onChange(nuevo);
  }

  const inicioActivo = inicioTemp ?? rango.fechaInicio;
  const finActivo = inicioTemp ?? rango.fechaFin;

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Seleccionar rango de fechas"
        aria-expanded={abierto}
        onClick={() => {
          setInicioTemp(null);
          setVista({ anio: anioBase, mes: mesBase });
          setAbierto((v) => !v);
        }}
        className="flex h-10 items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3 text-sm text-neutral-800 hover:bg-neutral-50 focus-visible:outline-primary-600"
      >
        <CalendarIcon className="h-4 w-4 text-neutral-500" />
        <span>
          {rango.fechaInicio === rango.fechaFin
            ? formatoCorto(rango.fechaInicio)
            : `${formatoCorto(rango.fechaInicio)} – ${formatoCorto(rango.fechaFin)}`}
        </span>
      </button>

      {abierto && (
        <div role="dialog" aria-label="Calendario de rango" className="absolute left-0 z-30 mt-1 w-72 rounded-xl border border-neutral-200 bg-white p-3 shadow-lg">
          <div className="mb-2 flex items-center justify-between">
            <button type="button" aria-label="Mes anterior" onClick={() => moverMes(-1)} className="rounded p-1 hover:bg-neutral-100">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm font-semibold text-neutral-800">{MESES[vista.mes - 1]} {vista.anio}</span>
            <button type="button" aria-label="Mes siguiente" onClick={() => moverMes(1)} className="rounded p-1 hover:bg-neutral-100">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <p className="mb-2 text-xs text-neutral-500">
            {inicioTemp ? 'Seleccione la fecha de fin' : 'Seleccione la fecha de inicio'}
          </p>
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-neutral-500">
            {DIAS_CORTOS.map((d) => <span key={d}>{d}</span>)}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {Array.from({ length: primerDiaSemana }).map((_, idx) => <span key={`e-${idx}`} />)}
            {Array.from({ length: totalDias }).map((_, idx) => {
              const dia = idx + 1;
              const fecha = aIso(vista.anio, vista.mes, dia);
              const esExtremo = fecha === inicioActivo || fecha === finActivo;
              const enRango = fecha > inicioActivo && fecha < finActivo;
              const deshabilitado = !!inicioTemp && !!maxDias && Math.abs(diffDias(fecha, inicioTemp)) >= maxDias;
              return (
                <button
                  key={fecha}
                  type="button"
                  disabled={deshabilitado}
                  onClick={() => seleccionarDia(fecha)}
                  className={cn(
                    'h-8 rounded-md text-xs font-medium transition-colors',
                    esExtremo && 'bg-primary-800 text-white',
                    enRango && 'bg-primary-100 text-primary-900',
                    !esExtremo && !enRango && !deshabilitado && 'text-neutral-700 hover:bg-neutral-100',
                    deshabilitado && 'cursor-not-allowed text-neutral-300',
                  )}
                >
                  {dia}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
