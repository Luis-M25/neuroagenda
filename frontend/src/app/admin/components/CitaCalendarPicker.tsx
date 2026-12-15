'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { horariosApi } from '@/lib/api-client';
import { cn, formatDateEs, toDateInputValue } from '@/lib/utils';
import { useCitaCalendar } from '../hooks/useCitaCalendar';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface CitaCalendarPickerProps {
  especialistaId: string;
  pacienteId?: string;
  fecha: string;
  horaInicio: string;
  onFechaChange: (fecha: string) => void;
  onHorarioChange: (inicio: string, fin: string) => void;
}

export function CitaCalendarPicker({
  especialistaId,
  pacienteId,
  fecha,
  horaInicio,
  onFechaChange,
  onHorarioChange,
}: CitaCalendarPickerProps) {
  const [calMonth, setCalMonth] = useState(Number(fecha.slice(5, 7)) - 1);
  const [calYear, setCalYear] = useState(Number(fecha.slice(0, 4)));
  const [citasMes, setCitasMes] = useState<any[]>([]);
  const [feriados, setFeriados] = useState<any[]>([]);
  const [bloqueos, setBloqueos] = useState<any[]>([]);
  const [horarioSemanal, setHorarioSemanal] = useState<any[]>([]);
  const [slots, setSlots] = useState<any[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotError, setSlotError] = useState('');

  const { getDayStatus, loadCitasDelMes, loadFeriados } = useCitaCalendar({
    wizardEspecialistaId: especialistaId,
    calMonth,
    calYear,
    citasDelMes: citasMes,
    feriados,
    bloqueos,
    horarioSemanal,
  });

  useEffect(() => {
    if (!especialistaId || !fecha) return;
    let vigente = true;
    setLoadingSlots(true);
    setSlotError('');
    horariosApi.getDisponibles(especialistaId, fecha, pacienteId)
      .then((res) => { if (vigente) setSlots(Array.isArray(res) ? res : []); })
      .catch(() => {
        if (!vigente) return;
        setSlots([]);
        setSlotError('No se pudieron cargar los horarios disponibles.');
      })
      .finally(() => { if (vigente) setLoadingSlots(false); });
    return () => { vigente = false; };
  }, [especialistaId, pacienteId, fecha]);

  useEffect(() => {
    let activo = true;
    (async () => {
      const [citas, fer, hor] = await Promise.all([
        loadCitasDelMes(especialistaId, calMonth, calYear),
        loadFeriados(),
        horariosApi.getByEspecialista(especialistaId, true).catch(() => []),
      ]);
      if (!activo) return;
      setCitasMes(Array.isArray(citas) ? citas : []);
      setFeriados(fer.feriados || []);
      setBloqueos(fer.bloqueos || []);
      setHorarioSemanal(Array.isArray(hor) ? hor : []);
    })();
    return () => { activo = false; };
  }, [especialistaId, calMonth, calYear, loadCitasDelMes, loadFeriados]);

  const handleDayClick = (day: number) => {
    const f = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (f === fecha) return;
    setSlots([]);
    onFechaChange(f);
    onHorarioChange('', '');
  };

  const cambiarMes = (delta: number) => {
    const objetivo = new Date(calYear, calMonth + delta, 1);
    const hoy = new Date();
    const minimo = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const maximo = new Date(hoy.getFullYear() + 1, hoy.getMonth(), 1);
    if (objetivo < minimo || objetivo >= maximo) return;
    setCalMonth(objetivo.getMonth());
    setCalYear(objetivo.getFullYear());
  };

  const dias: ReactNode[] = [];
  const primerDia = new Date(calYear, calMonth, 1).getDay();
  const totalDias = new Date(calYear, calMonth + 1, 0).getDate();
  for (let i = 0; i < primerDia; i++) dias.push(<div key={`v-${i}`} />);
  for (let d = 1; d <= totalDias; d++) {
    const fechaStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const status = getDayStatus(d);
    const seleccionado = fecha === fechaStr;
    dias.push(
      <button
        key={d}
        type="button"
        disabled={!status.clickable}
        aria-pressed={seleccionado}
        aria-label={`${formatDateEs(fechaStr)}, ${status.label}`}
        title={status.title}
        onClick={() => handleDayClick(d)}
        className={cn(
          'rounded-lg border px-0.5 py-1 text-center text-xs transition-colors',
          status.color,
          seleccionado && 'ring-2 ring-primary-500 ring-offset-1',
        )}
      >
        <span className="block font-semibold">{d}</span>
        <span className="block text-[8px] leading-none truncate">{status.label}</span>
      </button>,
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium text-neutral-700 mb-2">
          Fecha seleccionada: <strong>{formatDateEs(toDateInputValue(fecha))}</strong>
        </p>
        <div className="flex items-center justify-between mb-2">
           <button type="button" onClick={() => cambiarMes(-1)} aria-label="Mes anterior" className="p-1 rounded hover:bg-neutral-100 text-neutral-600">
            <ChevronLeft size={16} />
          </button>
          <span className="text-xs font-semibold capitalize">
            {new Date(calYear, calMonth).toLocaleDateString('es-EC', { month: 'long', year: 'numeric' })}
          </span>
           <button type="button" onClick={() => cambiarMes(1)} aria-label="Mes siguiente" className="p-1 rounded hover:bg-neutral-100 text-neutral-600">
            <ChevronRight size={16} />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-0.5">
          {['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa'].map((dia) => (
             <div key={dia} className="text-center text-[10px] font-semibold text-neutral-600 py-0.5">{dia}</div>
          ))}
          {dias}
        </div>
        <div className="flex flex-wrap gap-2 mt-2 text-[9px] text-neutral-400">
           <span className="bg-success-100 text-success-800 border border-success-300 rounded px-1">Disponible</span>
           <span className="bg-warning-100 text-warning-800 border border-warning-300 rounded px-1">Con citas</span>
           <span className="bg-orange-100 text-orange-800 border border-orange-300 rounded px-1">Feriado</span>
           <span className="bg-purple-100 text-purple-800 border border-purple-300 rounded px-1">Bloqueado</span>
        </div>
      </div>

      <div>
        <p className="text-sm font-medium text-neutral-700 mb-2">Turnos de 1 hora</p>
        {loadingSlots ? (
           <p role="status" className="text-sm text-neutral-600">Cargando horarios...</p>
        ) : slotError ? (
          <p role="alert" className="text-sm text-danger-600">{slotError}</p>
        ) : slots.length > 0 ? (
          <div className="grid grid-cols-[repeat(auto-fit,minmax(4.5rem,1fr))] gap-1.5">
            {slots.map((slot: any, i: number) => {
              const disponible = slot.estado === 'DISPONIBLE';
              const seleccionado = horaInicio === slot.horaInicio;
              const titulo = disponible
                ? `Disponible ${slot.horaInicio.slice(0, 5)} - ${slot.horaFin?.slice(0, 5) || ''}`
                : slot.estado === 'FERIADO' ? 'Feriado' : slot.estado === 'NO_LABORAL' ? 'No laborable' : 'Ocupado';
              return (
                <button
                  key={`${slot.horaInicio}-${i}`}
                  type="button"
                  disabled={!disponible}
                  aria-pressed={seleccionado}
                  aria-label={disponible ? titulo : `${slot.horaInicio}, ${titulo}`}
                  title={titulo}
                  onClick={() => onHorarioChange(slot.horaInicio, slot.horaFin)}
                  className={cn(
                    'rounded-lg border px-1 py-1.5 text-xs font-medium transition-colors',
                    !disponible && 'cursor-not-allowed border-neutral-100 bg-neutral-50 text-neutral-400 line-through',
                     disponible && seleccionado && 'border-primary-800 bg-primary-800 text-white',
                    disponible && !seleccionado && 'border-neutral-200 bg-white text-neutral-700 hover:border-primary-400 hover:bg-primary-50',
                  )}
                >
                  {slot.horaInicio.slice(0, 5)}
                </button>
              );
            })}
          </div>
        ) : (
           <p role="status" className="text-sm text-neutral-600">No hay horarios para esta fecha.</p>
        )}
        {horaInicio && (
          <p className="mt-2 text-xs text-neutral-600">
            Horario seleccionado: <strong>{horaInicio}</strong>
          </p>
        )}
      </div>
    </div>
  );
}
