'use client';

import { useMemo } from 'react';
import { addDaysStr, hoyEcuador, toDateInputValue } from '@/lib/utils';
import type { Cita, CitaDerivada } from '@/types/cita';
import AppointmentRow from './AppointmentRow';

interface AppointmentTableProps {
  citas: Cita[];
  expandedRecurrente: Set<string>;
  onToggleExpand: (id: string) => void;
  onOpenDetail: (c: Cita | CitaDerivada) => void;
  onOpenModify: (c: Cita | CitaDerivada) => void;
  onOpenCancel: (c: Cita | CitaDerivada) => void;
  onReload: () => void;
}

const columnas = [
  { titulo: 'Paciente', ancho: 'w-[19%]' },
  { titulo: 'Especialidad / Especialista', ancho: 'w-[20%]' },
  { titulo: 'Fecha y hora', ancho: 'w-[15%]' },
  { titulo: 'Consultorio', ancho: 'w-[13%]' },
  { titulo: 'Estado', ancho: 'w-[11%]' },
  { titulo: 'Acciones', ancho: 'w-[22%]' },
];

export default function AppointmentTable({
  citas, expandedRecurrente, onToggleExpand,
  onOpenDetail, onOpenModify, onOpenCancel, onReload,
}: AppointmentTableProps) {
  const hoy = hoyEcuador();
  const ayer = addDaysStr(hoy, -1);
  const ordenadas = useMemo(() => [...citas].sort((a, b) => {
    const fechaA = toDateInputValue(a.fecha);
    const fechaB = toDateInputValue(b.fecha);
    if (fechaA === fechaB) return (a.horaInicio || '').localeCompare(b.horaInicio || '');
    if (fechaA === hoy || fechaB === hoy) return fechaA === hoy ? -1 : 1;
    if (fechaA === ayer || fechaB === ayer) return fechaA === ayer ? -1 : 1;
    const futuraA = fechaA > hoy;
    const futuraB = fechaB > hoy;
    if (futuraA !== futuraB) return futuraA ? -1 : 1;
    return futuraA ? fechaA.localeCompare(fechaB) : fechaB.localeCompare(fechaA);
  }), [citas, hoy, ayer]);

  if (!ordenadas.length) {
    return <p role="status" className="p-4 text-center text-sm text-neutral-700">No se encontraron citas</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="responsive-list-table w-full text-sm table-fixed" role="table" aria-label="Citas">
        <colgroup>
          {columnas.map(({ titulo, ancho }) => <col key={titulo} className={ancho} />)}
        </colgroup>
        <thead role="rowgroup">
          <tr role="row" className="border-b border-neutral-200 bg-neutral-50 text-left text-neutral-900">
            {columnas.map(({ titulo }) => (
              <th key={titulo} scope="col" className="px-3 py-2 text-xs font-semibold first:rounded-tl-xl last:rounded-tr-xl last:text-right">{titulo}</th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {ordenadas.map((cita) => {
            const fecha = toDateInputValue(cita.fecha);
            const fechaVisible = fecha === hoy ? 'Hoy' : fecha === ayer ? 'Ayer' : fecha.split('-').reverse().join('/');
            return (
              <AppointmentRow
                key={cita.id}
                cita={cita}
                fechaVisible={fechaVisible}
                isExpanded={expandedRecurrente.has(cita.id)}
                onToggleExpand={() => onToggleExpand(cita.id)}
                onOpenDetail={onOpenDetail}
                onOpenModify={onOpenModify}
                onOpenCancel={onOpenCancel}
                onReload={onReload}
              />
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
