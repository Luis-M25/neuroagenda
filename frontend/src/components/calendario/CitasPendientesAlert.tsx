'use client';

import { useId, useState } from 'react';
import dynamic from 'next/dynamic';
import { AlertTriangle, CalendarClock, Trash2 } from 'lucide-react';
import { cantidadConUnidad, cn, etiquetaEstadoCita, formatDateEs, getEstadoCitaColor } from '@/lib/utils';
import { nombreVisible } from '@/lib/nombres-persona';
import { DialogoModal } from '@/components/ui/dialogo-modal';
import { Button } from '@/components/ui/button';
import { TextoArea } from '@/components/forms/CampoConContador';
import type { ControlCitasPendientes, Pendiente } from './bloqueo/citas-pendientes';

const ReagendarCitasAfectadas = dynamic(() => import('./bloqueo/ReagendarCitasAfectadas'), { ssr: false });

/** Diálogo común a toda suspensión o bloqueo con citas por atender: cancelarlas o reagendarlas. */
export function CitasPendientesAlert({ control }: { control: ControlCitasPendientes }) {
  if (!control.pendiente) return null;
  return <Dialogo control={control} pendiente={control.pendiente} />;
}

function Dialogo({ control, pendiente }: { control: ControlCitasPendientes; pendiente: Pendiente }) {
  const { citas, solicitud } = pendiente;
  const [motivo, setMotivo] = useState(solicitud.motivo);
  const [reagendando, setReagendando] = useState(false);
  const tituloId = useId();
  const verbo = solicitud.accion;
  const borradores = citas.filter((c) => c.consultaEnBorrador).length;

  if (reagendando) {
    return (
      <ReagendarCitasAfectadas
        citas={citas}
        afecta={solicitud.afecta}
        motivo={motivo}
        onAplicadas={control.quitar}
        onClose={() => setReagendando(false)}
        onComplete={() => { setReagendando(false); control.intentar(solicitud, { motivo: motivo.trim() || undefined }); }}
      />
    );
  }

  return (
    <DialogoModal tituloId={tituloId} onClose={control.cerrar} className="max-w-2xl">
      <div className="flex items-start gap-3 border-b bg-warning-50 p-5">
        <AlertTriangle size={22} aria-hidden="true" className="mt-0.5 shrink-0 text-warning-600" />
        <div>
          <h2 id={tituloId} className="text-base font-semibold text-neutral-900">Citas pendientes encontradas</h2>
          <p className="text-sm text-warning-700">
            {citas.length > 0
              ? `Hay ${cantidadConUnidad(citas.length, 'cita pendiente', 'citas pendientes')} en las fechas afectadas. Cancélelas o reagéndelas para poder ${verbo}.`
              : `Ya no quedan citas por resolver. Puede ${verbo}.`}
          </p>
        </div>
      </div>
      <div className="space-y-4 p-5">
        {citas.length > 0 && (
          <>
            <div className="max-h-56 overflow-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-neutral-50 text-left text-xs text-neutral-600">
                    <th className="px-3 py-2 font-semibold">Fecha</th>
                    <th className="px-3 py-2 font-semibold">Hora</th>
                    <th className="px-3 py-2 font-semibold">Paciente</th>
                    <th className="px-3 py-2 font-semibold">Especialista</th>
                    <th className="px-3 py-2 font-semibold">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {citas.map((c) => (
                    <tr key={c.id} className="border-t">
                      <td className="px-3 py-2">{formatDateEs(c.fecha.slice(0, 10))}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{c.horaInicio?.substring(0, 5)} – {c.horaFin?.substring(0, 5)}</td>
                      <td className="px-3 py-2">
                        {nombreVisible(c.paciente ?? {})}
                        {c.consultaEnBorrador && <span className="block text-[10px] text-warning-700">Consulta en borrador</span>}
                      </td>
                      <td className="px-3 py-2">{nombreVisible(c.especialista ?? {})}</td>
                      <td className="px-3 py-2">
                        <span className={cn('inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium', getEstadoCitaColor(c.estado))}>{etiquetaEstadoCita(c.estado)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <label className="block text-sm font-medium text-neutral-700">
              Motivo (obligatorio para cancelar las citas)
              <TextoArea value={motivo} onChange={(e) => setMotivo(e.target.value)} rows={2} maxLength={500}
                className="mt-1 w-full resize-none rounded-lg border border-neutral-300 px-3 py-2 text-sm font-normal" />
            </label>
            <p className="text-xs text-neutral-500">La cancelación no se puede deshacer.</p>
            {borradores > 0 && (
              <p role="status" className="text-xs text-warning-700">
                Hay consultas en borrador y esas citas no se pueden cancelar: reagéndelas con su especialista o pida que las firmen.
              </p>
            )}
          </>
        )}
      </div>
      <div className="flex flex-col-reverse gap-2 border-t bg-neutral-50 px-5 py-3 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={control.cerrar}>Volver</Button>
        {citas.length > 0 ? (
          <>
            <Button type="button" variant="outline" icon={<CalendarClock size={16} />} disabled={control.procesando} onClick={() => setReagendando(true)}>
              Reagendar citas
            </Button>
            <Button type="button" variant="danger" icon={<Trash2 size={16} />} disabled={control.procesando || !motivo.trim() || borradores > 0}
              onClick={() => control.intentar(solicitud, { cancelarCitas: true, motivo: motivo.trim() })}>
              {control.procesando ? 'Procesando...' : `Cancelar citas y ${verbo}`}
            </Button>
          </>
        ) : (
          <Button type="button" disabled={control.procesando} onClick={() => control.intentar(solicitud)}>
            Completar
          </Button>
        )}
      </div>
    </DialogoModal>
  );
}
