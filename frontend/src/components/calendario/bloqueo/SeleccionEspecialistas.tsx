'use client';

import { useMemo, useState } from 'react';
import { CheckSquare, Search, Square, Users } from 'lucide-react';
import { TextoInput } from '@/components/forms/CampoConContador';
import { coincidePersona } from '@/lib/busqueda-persona';
import { nombreVisible } from '@/lib/nombres-persona';
import { cantidadConUnidad } from '@/lib/utils';

interface Props {
  especialistas: any[];
  seleccionados: Set<string>;
  onCambiar: (seleccionados: Set<string>) => void;
  citasPorEspecialista: Record<string, number>;
}

const getEsp = (e: any) => e.especialista || e;
const getEspId = (e: any): string => e.especialista?.id || e.id;

/** Tabla con búsqueda para elegir los especialistas que se van a bloquear un día. */
export function SeleccionEspecialistas({ especialistas, seleccionados, onCambiar, citasPorEspecialista }: Props) {
  const [especialidad, setEspecialidad] = useState('');
  const [busqueda, setBusqueda] = useState('');

  const especialidades = useMemo(
    () => Array.from(new Set(especialistas.map((e) => getEsp(e).especialidad).filter(Boolean))).sort() as string[],
    [especialistas],
  );
  const filtrados = especialistas.filter((e) => coincidePersona(getEsp(e), busqueda)
    && (!especialidad || getEsp(e).especialidad === especialidad));
  const todosMarcados = filtrados.length > 0 && filtrados.every((e) => seleccionados.has(getEspId(e)));
  const citas = especialistas.filter((e) => seleccionados.has(getEspId(e)))
    .reduce((total, e) => total + (citasPorEspecialista[getEspId(e)] || 0), 0);

  const cambiar = (ids: string[], marcar: boolean) => {
    const nuevos = new Set(seleccionados);
    for (const id of ids) {
      if (marcar) nuevos.add(id);
      else nuevos.delete(id);
    }
    onCambiar(nuevos);
  };
  const marcarTodos = () => cambiar(filtrados.map(getEspId), true);
  const desmarcarTodos = () => cambiar(filtrados.map(getEspId), false);

  return (
    <>
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={15} />
          <TextoInput type="text" placeholder="Buscar especialista..." value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-neutral-200 rounded-lg text-sm" />
        </div>
        <select value={especialidad} onChange={(e) => setEspecialidad(e.target.value)} aria-label="Especialidad"
          className="flex-1 border border-neutral-200 rounded-lg px-3 py-2 text-sm">
          <option value="">Todas las especialidades</option>
          {especialidades.map((esp) => <option key={esp} value={esp}>{esp}</option>)}
        </select>
        <div className="flex gap-2">
          <button onClick={marcarTodos} className="px-3 py-2 text-xs font-medium text-primary-700 bg-primary-50 border border-primary-200 rounded-lg hover:bg-primary-100 inline-flex items-center gap-1">
            <CheckSquare size={14} /> Marcar todos
          </button>
          <button onClick={desmarcarTodos} className="px-3 py-2 text-xs font-medium text-neutral-600 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50 inline-flex items-center gap-1">
            <Square size={14} /> Desmarcar
          </button>
        </div>
      </div>

      <div className="border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-neutral-50 text-left">
              <th className="px-4 py-2.5 text-xs font-semibold text-neutral-600 w-10">
                <button onClick={todosMarcados ? desmarcarTodos : marcarTodos} className="hover:text-primary-600" aria-label="Marcar o desmarcar la lista">
                  {todosMarcados ? <CheckSquare size={16} /> : <Square size={16} />}
                </button>
              </th>
              <th className="px-4 py-2.5 text-xs font-semibold text-neutral-600">Especialista</th>
              <th className="px-4 py-2.5 text-xs font-semibold text-neutral-600">Especialidad</th>
              <th className="px-4 py-2.5 text-xs font-semibold text-neutral-600 text-right">Citas pendientes</th>
            </tr>
          </thead>
          <tbody>
            {filtrados.length === 0 && (
              <tr className="border-t">
                <td colSpan={4} className="px-4 py-6 text-center text-sm text-neutral-400">No se encontraron especialistas</td>
              </tr>
            )}
            {filtrados.map((e) => {
              const esp = getEsp(e);
              const id = getEspId(e);
              const cantidad = citasPorEspecialista[id] || 0;
              return (
                <tr key={id} className="border-t hover:bg-neutral-50">
                  <td className="px-4 py-2.5">
                    <button onClick={() => cambiar([id], !seleccionados.has(id))}
                      aria-label={`Seleccionar a ${nombreVisible(esp)}`} aria-pressed={seleccionados.has(id)}>
                      {seleccionados.has(id)
                        ? <CheckSquare size={18} className="text-primary-600" />
                        : <Square size={18} className="text-neutral-400" />}
                    </button>
                  </td>
                  <td className="px-4 py-2.5 font-medium text-neutral-900">{nombreVisible(esp)}</td>
                  <td className="px-4 py-2.5 text-neutral-600">{esp.especialidad || '-'}</td>
                  <td className="px-4 py-2.5 text-right">
                    {cantidad > 0
                      ? <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-warning-50 text-warning-700">{cantidad}</span>
                      : <span className="text-neutral-400 text-xs">0</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {seleccionados.size > 0 && (
        <div className="bg-neutral-50 rounded-xl p-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-neutral-700">
            <Users size={16} className="text-neutral-500" />
            <span><strong>{seleccionados.size}</strong> {seleccionados.size === 1 ? 'especialista' : 'especialistas'}</span>
          </div>
          {citas > 0 && (
            <span className="text-sm text-warning-700 bg-warning-50 px-2 py-1 rounded-lg">{cantidadConUnidad(citas, 'cita', 'citas')}</span>
          )}
        </div>
      )}
    </>
  );
}
