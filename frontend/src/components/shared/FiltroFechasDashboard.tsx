'use client';

import { useId, useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { todayStr } from '@/lib/utils';
import { desplazarPeriodo, resolverRangoDashboard, valorPeriodo, type RangoDashboard, type UnidadDashboard } from './rango-fechas-dashboard';

export type { RangoDashboard } from './rango-fechas-dashboard';

const unidades = {
  dia: { label: 'Día', tipo: 'date', campo: 'Fecha', paso: 'un día', ayuda: '' },
  semana: { label: 'Semana', tipo: 'week', campo: 'Semana', paso: 'una semana', ayuda: 'Semanas completas, de lunes a domingo. Formato manual: AAAA-WSS (ejemplo: 2026-W05).' },
  mes: { label: 'Mes', tipo: 'month', campo: 'Mes', paso: 'un mes', ayuda: 'Meses completos. Formato manual: AAAA-MM (ejemplo: 2026-02).' },
} as const;

function mostrarRango(rango: RangoDashboard, unidad: UnidadDashboard) {
  return {
    fechaInicio: valorPeriodo(rango.fechaInicio, unidad),
    fechaFin: valorPeriodo(rango.fechaFin, unidad),
  };
}

export function FiltroFechasDashboard({ rango, onChange }: {
  rango: RangoDashboard;
  onChange: (rango: RangoDashboard) => void;
}) {
  const [borrador, setBorrador] = useState(rango);
  const [unidad, setUnidad] = useState<UnidadDashboard>('dia');
  const [error, setError] = useState('');
  const id = useId();
  const errorId = `${id}-error`;
  const ayudaId = `${id}-ayuda`;
  const configuracion = unidades[unidad];
  const descripcion = error ? errorId : configuracion.ayuda ? ayudaId : undefined;

  function aplicar(fechas: RangoDashboard, periodo = unidad) {
    setBorrador(mostrarRango(fechas, periodo));
    setError('');
    onChange(fechas);
  }

  function filtrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fechas = resolverRangoDashboard(borrador, unidad);
    if (!fechas) {
      setError(`Completa Desde y Hasta con un valor válido para ${configuracion.label.toLowerCase()}.`);
    } else if (borrador.fechaFin < borrador.fechaInicio) {
      setError('Hasta debe ser igual o posterior a Desde.');
    } else {
      aplicar(fechas);
    }
  }

  function desplazar(paso: number) {
    const fechas = resolverRangoDashboard({
      fechaInicio: desplazarPeriodo(rango.fechaInicio, unidad, paso),
      fechaFin: desplazarPeriodo(rango.fechaFin, unidad, paso),
    }, unidad);
    if (fechas) aplicar(fechas);
  }

  return (
    <form aria-label="Filtrar por rango de fechas" onSubmit={filtrar} className="space-y-2">
      <div role="group" aria-label="Unidad del período" className="inline-flex flex-wrap gap-1 rounded-xl border border-neutral-200 bg-neutral-50 p-1">
        {(Object.keys(unidades) as UnidadDashboard[]).map((opcion) => (
          <Button key={opcion} type="button" size="sm" variant={unidad === opcion ? 'primary' : 'ghost'}
            aria-pressed={unidad === opcion} onClick={() => {
              if (unidad === opcion) return;
              setUnidad(opcion);
              setBorrador(mostrarRango(rango, opcion));
              setError('');
            }}>
            {unidades[opcion].label}
          </Button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-2 sm:gap-3">
        {(['fechaInicio', 'fechaFin'] as const).map((campo) => (
          <label key={campo} className="flex min-w-0 flex-col gap-1 text-sm font-medium text-neutral-700">
            {configuracion.campo} {campo === 'fechaInicio' ? 'desde' : 'hasta'}
            <input key={unidad} type={configuracion.tipo} value={borrador[campo]} aria-invalid={!!error} aria-describedby={descripcion}
              placeholder={unidad === 'semana' ? 'AAAA-WSS' : unidad === 'mes' ? 'AAAA-MM' : undefined}
              onChange={(event) => {
                setBorrador({ ...borrador, [campo]: event.target.value });
                setError('');
              }}
              className="h-9 w-full rounded-lg border border-neutral-300 bg-white px-2 text-sm focus-visible:outline-primary-600"
            />
          </label>
        ))}
        <Button type="submit" size="sm">Filtrar</Button>
        <div className="flex gap-1">
          <Button type="button" variant="outline" size="sm" aria-label={`Mover el período ${configuracion.paso} atrás`} onClick={() => desplazar(-1)}><ChevronLeft size={16} /></Button>
          <Button type="button" variant="outline" size="sm" onClick={() => {
            const hoy = todayStr();
            setUnidad('dia');
            aplicar({ fechaInicio: hoy, fechaFin: hoy }, 'dia');
          }}>Hoy</Button>
          <Button type="button" variant="outline" size="sm" aria-label={`Mover el período ${configuracion.paso} adelante`} onClick={() => desplazar(1)}><ChevronRight size={16} /></Button>
        </div>
      </div>
      {error && <p id={errorId} role="alert" className="text-sm text-danger-700">{error}</p>}
      {configuracion.ayuda && <p id={ayudaId} className="text-xs text-neutral-600">{configuracion.ayuda}</p>}
    </form>
  );
}
