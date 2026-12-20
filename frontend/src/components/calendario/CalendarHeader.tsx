'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { EstadoCita } from '@/types/api';
import { STATUS_COLORS, STATUS_LABELS } from './calendar-utils';

interface CalendarHeaderProps {
  weekLabel: string;
  onToday: () => void;
  onPrevWeek: () => void;
  onNextWeek: () => void;
}

export default function CalendarHeader({ weekLabel, onToday, onPrevWeek, onNextWeek }: CalendarHeaderProps) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-neutral-100 p-3 mb-3 space-y-2">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-xl font-bold text-neutral-900">Calendario de citas</h1>
        <div className="flex items-center gap-2">
          <button
            onClick={onToday}
             className="inline-flex h-8 items-center px-3 bg-primary-800 text-white rounded-lg text-sm font-medium hover:bg-primary-900 transition-colors"
            aria-label="Ir al día de hoy"
          >
            Hoy
          </button>
          <div className="flex h-8 border border-neutral-200 rounded-lg overflow-hidden">
             <button onClick={onPrevWeek} className="flex w-8 items-center justify-center hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-800" aria-label="Semana anterior">
              <ChevronLeft size={16} className="text-neutral-500" />
            </button>
            <div className="w-px bg-neutral-200" />
             <button onClick={onNextWeek} className="flex w-8 items-center justify-center hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-800" aria-label="Siguiente semana">
              <ChevronRight size={16} className="text-neutral-500" />
            </button>
          </div>
           <span role="status" className="text-sm font-semibold text-neutral-700">{weekLabel}</span>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
         <span className="text-neutral-600 font-medium mr-1">Estados:</span>
        {Object.entries(STATUS_LABELS).map(([key, label]) => (
          <span key={key} className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: STATUS_COLORS[key as EstadoCita] }} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
