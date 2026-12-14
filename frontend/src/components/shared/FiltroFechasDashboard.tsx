'use client';

import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { hoyEcuador, isValidDate } from '@/lib/utils';
import { esRangoValido, rangoDelDia, rangoDelMes, rangoDeLaSemana, type RangoDashboard } from './rango-fechas-dashboard';

export type { RangoDashboard } from './rango-fechas-dashboard';

function mismosDias(a: RangoDashboard, b: RangoDashboard) {
  return a.fechaInicio === b.fechaInicio && a.fechaFin === b.fechaFin;
}

export function FiltroFechasDashboard({ rango, onChange }: {
  rango: RangoDashboard;
  onChange: (rango: RangoDashboard) => void;
}) {
  const [borrador, setBorrador] = useState(rango);
  const [error, setError] = useState('');
  const id = useId();
  const errorId = `${id}-error`;
  const hoy = hoyEcuador();
  const atajos = [
    { label: 'Hoy', rango: rangoDelDia(hoy) },
    { label: 'Esta semana', rango: rangoDeLaSemana(hoy) },
    { label: 'Este mes', rango: rangoDelMes(hoy) },
  ];

  function aplicar(nuevo: RangoDashboard) {
    setBorrador(nuevo);
    setError('');
    onChange(nuevo);
  }

  function filtrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isValidDate(borrador.fechaInicio) || !isValidDate(borrador.fechaFin)) {
      setError('Selecciona una fecha válida en Desde y Hasta.');
    } else if (!esRangoValido(borrador)) {
      setError('Hasta debe ser igual o posterior a Desde.');
    } else {
      aplicar(borrador);
    }
  }

  const esUnDia = mismosDias(borrador, rangoDelDia(hoy));
  const campos = esUnDia ? (['fechaInicio'] as const) : (['fechaInicio', 'fechaFin'] as const);

  return (
    <form aria-label="Filtrar por rango de fechas" onSubmit={filtrar} className="space-y-2">
      <div className="flex flex-wrap items-end gap-2 sm:gap-3">
        {campos.map((campo) => (
          <label key={campo} className="flex min-w-0 flex-col gap-1 text-sm font-medium text-neutral-700">
            {esUnDia ? 'Fecha' : campo === 'fechaInicio' ? 'Desde' : 'Hasta'}
            <input type="date" value={borrador[campo]} aria-invalid={!!error} aria-describedby={error ? errorId : undefined}
              onChange={(event) => {
                const val = event.target.value;
                setBorrador(esUnDia ? { fechaInicio: val, fechaFin: val } : { ...borrador, [campo]: val });
                setError('');
              }}
              className="h-9 w-full rounded-lg border border-neutral-300 bg-white px-2 text-sm focus-visible:outline-primary-600"
            />
          </label>
        ))}
        <Button type="submit" size="sm">Filtrar</Button>
        <div role="group" aria-label="Períodos rápidos" className="flex flex-wrap gap-1">
          {atajos.map((atajo) => (
            <Button key={atajo.label} type="button" size="sm" variant={mismosDias(rango, atajo.rango) ? 'secondary' : 'outline'}
              aria-pressed={mismosDias(rango, atajo.rango)} onClick={() => aplicar(atajo.rango)}>
              {atajo.label}
            </Button>
          ))}
        </div>
      </div>
      {error && <p id={errorId} role="alert" className="text-sm text-danger-700">{error}</p>}
    </form>
  );
}
