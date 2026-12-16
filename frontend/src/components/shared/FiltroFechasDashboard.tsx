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
  const [modo, setModo] = useState<'dia' | 'semana' | 'mes'>('dia');
  const hoy = hoyEcuador();
  const atajos = [
    { id: 'dia' as const, label: 'Hoy', rango: rangoDelDia(hoy) },
    { id: 'semana' as const, label: 'Esta semana', rango: rangoDeLaSemana(hoy) },
    { id: 'mes' as const, label: 'Este mes', rango: rangoDelMes(hoy) },
  ];
  const maxDias = modo === 'dia' ? 1 : modo === 'semana' ? 7 : 30;

  return (
    <div aria-label="Filtrar por rango de fechas" className="flex flex-wrap items-center gap-2 sm:gap-3">
      <CalendarioRango rango={rango} maxDias={maxDias} onChange={onChange} />
      <div role="group" aria-label="Períodos rápidos" className="flex flex-wrap gap-1">
        {atajos.map((atajo) => (
          <Button key={atajo.label} type="button" size="md" variant={mismosDias(rango, atajo.rango) ? 'secondary' : 'outline'}
            aria-pressed={mismosDias(rango, atajo.rango)}
            onClick={() => {
              setModo(atajo.id);
              onChange(atajo.rango);
            }}>
            {atajo.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
