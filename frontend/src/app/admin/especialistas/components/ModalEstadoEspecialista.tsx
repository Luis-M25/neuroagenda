'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { TextoArea } from '@/components/forms/CampoConContador';
import { CitasPendientesAlert } from '@/components/calendario/CitasPendientesAlert';
import { useCitasPendientes } from '@/components/calendario/bloqueo/citas-pendientes';
import { nombreVisible } from '@/lib/nombres-persona';
import { cn } from '@/lib/utils';
import { solicitudCambioEstado } from '../../hooks/cambio-estado';
import type { Especialista } from '@/types/api';

interface Props {
  objetivo: any;
  onCerrar: () => void;
  onGuardado: () => void;
}

type Campo = 'fechaInicio' | 'fechaFin';

function errores(fechaInicio: string, fechaFin: string): Partial<Record<Campo, string>> {
  return {
    ...(!fechaInicio ? { fechaInicio: 'Fecha de inicio es obligatoria (ISO 9001)' } : {}),
    ...(!fechaFin ? { fechaFin: 'Fecha de fin es obligatoria (ISO 9001)' }
      : fechaInicio && fechaFin <= fechaInicio ? { fechaFin: 'Fecha fin debe ser posterior a fecha inicio (ISO 8601)' } : {}),
  };
}

export function ModalEstadoEspecialista({ objetivo, onCerrar, onGuardado }: Props) {
  const actual = objetivo.especialista || objetivo;
  const [estado, setEstado] = useState<NonNullable<Especialista['estado']>>(actual.estado || 'HABILITADO');
  const [fechas, setFechas] = useState<Record<Campo, string>>({
    fechaInicio: actual.fechaInicioSuspension?.split('T')[0] ?? '',
    fechaFin: actual.fechaFinSuspension?.split('T')[0] ?? '',
  });
  const [motivo, setMotivo] = useState('');
  const [tocados, setTocados] = useState<Partial<Record<Campo, boolean>>>({});
  const citas = useCitasPendientes();
  const suspendido = estado === 'SUSPENDIDO_TEMPORAL';
  const fallos = suspendido ? errores(fechas.fechaInicio, fechas.fechaFin) : {};

  const guardar = () => {
    if (Object.keys(fallos).length > 0) {
      setTocados({ fechaInicio: true, fechaFin: true });
      toast.error('Corrija los errores antes de guardar');
      return;
    }
    citas.intentar(solicitudCambioEstado({
      especialistas: [objetivo], estado, desde: fechas.fechaInicio, hasta: fechas.fechaFin, motivo,
      mensaje: 'Estado actualizado',
      onExito: () => { onCerrar(); onGuardado(); },
    }));
  };

  const campoFecha = (nombre: Campo, etiqueta: string) => {
    const error = tocados[nombre] ? fallos[nombre] : undefined;
    return (
      <div>
        <label className={cn('block text-sm font-medium mb-1', error ? 'text-danger-700' : 'text-neutral-700')}>
          {etiqueta} <span className="text-danger-600">*</span>
        </label>
        <input type="date" aria-label={etiqueta} value={fechas[nombre]}
          onChange={(e) => setFechas((prev) => ({ ...prev, [nombre]: e.target.value }))}
          onBlur={() => setTocados((prev) => ({ ...prev, [nombre]: true }))}
          className={cn('w-full border rounded-lg px-3 py-2', error && 'border-danger-400')} />
        {error && <p className="text-xs text-danger-600 mt-1">{error}</p>}
      </div>
    );
  };

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
        <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg mx-4">
          <div className="flex items-center justify-between p-6 border-b">
            <h2 className="text-lg font-bold">Cambiar estado — {nombreVisible(actual)}</h2>
            <button onClick={onCerrar} aria-label="Cerrar" className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
          </div>
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 mb-1">Estado</label>
              <select value={estado} aria-label="Estado" onChange={(e) => setEstado(e.target.value as typeof estado)} className="w-full border rounded-lg px-3 py-2">
                <option value="HABILITADO">Habilitado</option>
                <option value="DESHABILITADO">Deshabilitado</option>
                <option value="SUSPENDIDO_TEMPORAL">Suspendido temporalmente</option>
              </select>
            </div>
            {suspendido && (
              <div className="grid grid-cols-2 gap-4">
                {campoFecha('fechaInicio', 'Fecha de inicio')}
                {campoFecha('fechaFin', 'Fecha de fin')}
              </div>
            )}
            {estado !== 'HABILITADO' && (
              <label className="block text-sm font-medium text-neutral-700">
                Motivo
                <TextoArea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={500}
                  placeholder="Obligatorio si hay citas que cancelar" className="mt-1 w-full resize-none rounded-lg border px-3 py-2 text-sm font-normal" />
              </label>
            )}
          </div>
          <div className="flex items-center justify-end gap-2 p-6 border-t">
            <button onClick={onCerrar} className="px-4 py-2 border rounded-lg hover:bg-neutral-50">Cancelar</button>
            <button onClick={guardar} disabled={citas.procesando} className="px-6 py-2 bg-primary-800 text-white rounded-lg hover:bg-primary-900 disabled:opacity-50">
              Guardar
            </button>
          </div>
        </div>
      </div>
      <CitasPendientesAlert control={citas} />
    </>
  );
}
