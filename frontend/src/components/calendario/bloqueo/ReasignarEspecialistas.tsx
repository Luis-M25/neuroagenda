'use client';

import { nombreVisible } from '@/lib/nombres-persona';
import { formatDateEs } from '@/lib/utils';
import type { Afecta } from '../anulacion/turnos-semana';
import type { CitaDia } from '../ReagendarDiaModal';

interface Props {
  /** Citas con su especialista original. */
  citas: CitaDia[];
  especialistas: any[];
  afecta?: Afecta;
  /** Nuevo especialista elegido para cada cita. */
  elegidos: Record<string, string>;
  onElegir: (citaIds: string[], especialistaId: string) => void;
}

const datos = (e: any) => e.especialista || e;
const igual = (a?: string, b?: string) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();
const sinFin = (afecta: Afecta | undefined, especialistaId: string) => !!afecta?.(especialistaId, '9999-12-31');

/** El titular y los colegas habilitados de su especialidad que no queden fuera indefinidamente. */
function opciones(cita: CitaDia, especialistas: any[], afecta?: Afecta) {
  return especialistas.filter((e) => {
    const esp = datos(e);
    if (esp.id === cita.especialistaId) return true;
    return igual(esp.especialidad, cita.especialidad) && (esp.estado ?? 'HABILITADO') === 'HABILITADO'
      && e.activo !== false && !sinFin(afecta, esp.id);
  });
}

const SELECT = 'rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs disabled:bg-neutral-100 disabled:text-neutral-500';

/** Permite pasar las citas afectadas a otro especialista antes de buscarles horario. */
export function ReasignarEspecialistas({ citas, especialistas, afecta, elegidos, onElegir }: Props) {
  const titulares = Array.from(new Set(citas.map((c) => c.especialistaId)));
  if (titulares.length === 0) return null;
  const indefinido = titulares.some((id) => sinFin(afecta, id));

  return (
    <details open={indefinido || undefined} className="mb-4 rounded-xl border border-neutral-200 p-3">
      <summary className="cursor-pointer text-sm font-semibold text-neutral-800">Quién atenderá cada cita</summary>
      <div className="mt-2 max-h-52 space-y-3 overflow-y-auto">
        {titulares.map((titular) => {
          const suyas = citas.filter((c) => c.especialistaId === titular);
          const movibles = suyas.filter((c) => !c.consultaEnBorrador && igual(c.especialidad, suyas[0].especialidad));
          const colegas = movibles.length ? opciones(movibles[0], especialistas, afecta).filter((e) => datos(e).id !== titular) : [];
          return (
            <div key={titular} className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-neutral-900">
                  {suyas[0].especialista}
                  {sinFin(afecta, titular) && <span className="text-warning-700"> · sin fecha de regreso: elija otro especialista</span>}
                </p>
                {movibles.length > 1 && colegas.length > 0 && (
                  <select aria-label={`Pasar todas las citas de ${suyas[0].especialista}`} className={SELECT} value=""
                    onChange={(e) => e.target.value && onElegir(movibles.map((c) => c.id), e.target.value)}>
                    <option value="">Pasar todas a…</option>
                    {colegas.map((e) => <option key={datos(e).id} value={datos(e).id}>{nombreVisible(datos(e))}</option>)}
                  </select>
                )}
              </div>
              {suyas.map((c) => {
                const disponibles = opciones(c, especialistas, afecta);
                return (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-1.5 text-xs text-neutral-600">
                    <span>{formatDateEs(c.fecha)} · {c.horaInicio.slice(0, 5)} · {c.paciente}</span>
                    {c.consultaEnBorrador ? (
                      <span className="text-warning-700">Consulta en borrador: solo con su titular</span>
                    ) : disponibles.length <= 1 ? (
                      <span>No hay otro especialista de {c.especialidad}</span>
                    ) : (
                      <select aria-label={`Especialista para la cita de ${c.paciente} del ${c.fecha}`} className={SELECT}
                        value={elegidos[c.id] ?? titular} onChange={(e) => onElegir([c.id], e.target.value)}>
                        {disponibles.map((e) => <option key={datos(e).id} value={datos(e).id}>{nombreVisible(datos(e))}</option>)}
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </details>
  );
}
