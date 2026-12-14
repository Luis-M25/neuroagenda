'use client';

import { useId, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { hoyEcuador, isValidDate } from '@/lib/utils';
import { CalendarioRango } from './CalendarioRango';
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

  const maxDias = mismosDias(rango, rangoDeLaSemana(hoy))
    ? 7
    : mismosDias(rango, rangoDelMes(hoy))
      ? 30
      : undefined;

  return (
    <div aria-label="Filtrar por rango de fechas" className="flex flex-wrap items-center gap-2 sm:gap-3">
      <CalendarioRango rango={rango} maxDias={maxDias} onChange={onChange} />
      <div role="group" aria-label="Períodos rápidos" className="flex flex-wrap gap-1">
        {atajos.map((atajo) => (
          <Button key={atajo.label} type="button" size="sm" variant={mismosDias(rango, atajo.rango) ? 'secondary' : 'outline'}
            aria-pressed={mismosDias(rango, atajo.rango)} onClick={() => onChange(atajo.rango)}>
            {atajo.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
