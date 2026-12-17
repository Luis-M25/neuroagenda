'use client';

import { useState } from 'react';
import { Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { TextoArea, TextoInput } from '@/components/forms/CampoConContador';
import { Button } from '@/components/ui/button';
import { nombreVisible } from '@/lib/nombres-persona';
import { cantidadConUnidad, cn } from '@/lib/utils';

export interface DatosFormulario {
  nombre: string;
  descripcion: string;
  fechaInicio: string;
  fechaFin: string;
  indefinido: boolean;
  /** Ids de especialista (no de usuario). */
  especialistaIds: string[];
}

interface Props {
  inicial: DatosFormulario;
  editando: boolean;
  especialistas: any[];
  especialidades: string[];
  enviando: boolean;
  onCerrar: () => void;
  onGuardar: (datos: DatosFormulario) => void;
}

const CAMPO = 'w-full border border-neutral-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-hidden disabled:bg-neutral-100 disabled:text-neutral-400';
const ETIQUETA = 'block text-sm font-medium text-neutral-700 mb-1';
const datosDe = (e: any) => e.especialista || e;
const habilitado = (e: any) => (datosDe(e).estado || 'HABILITADO') === 'HABILITADO';

export function FormularioBloqueo({ inicial, editando, especialistas, especialidades, enviando, onCerrar, onGuardar }: Props) {
  const [form, setForm] = useState(inicial);
  const [busqueda, setBusqueda] = useState('');
  const [especialidad, setEspecialidad] = useState('');
  const [abierto, setAbierto] = useState(false);

  const elegido = (e: any) => form.especialistaIds.includes(datosDe(e).id);
  // Los no habilitados solo se muestran si ya forman parte del bloqueo que se edita.
  const disponibles = especialistas.filter((e) => habilitado(e) || elegido(e));
  const filtrados = disponibles.filter((e) => nombreVisible(datosDe(e)).toLowerCase().includes(busqueda.toLowerCase())
    && (!especialidad || datosDe(e).especialidad === especialidad));
  const seleccionados = especialistas.filter(elegido);

  const cambiar = (parte: Partial<DatosFormulario>) => setForm((prev) => ({ ...prev, ...parte }));
  const alternar = (id: string) => cambiar({
    especialistaIds: form.especialistaIds.includes(id)
      ? form.especialistaIds.filter((otro) => otro !== id)
      : [...form.especialistaIds, id],
  });

  const elegirEspecialidad = (valor: string) => {
    setEspecialidad(valor);
    if (!valor) return;
    const ids: string[] = especialistas.filter((e) => habilitado(e) && datosDe(e).especialidad === valor).map((e) => datosDe(e).id);
    cambiar({ especialistaIds: Array.from(new Set([...form.especialistaIds, ...ids])) });
    toast.success(`Selección de ${valor}: ${cantidadConUnidad(ids.length, 'especialista', 'especialistas')}.`);
  };

  const guardar = () => {
    if (!form.nombre.trim()) return toast.error('El nombre es obligatorio');
    if (!form.fechaInicio) return toast.error('La fecha de inicio es obligatoria');
    if (!form.indefinido && !form.fechaFin) return toast.error('Debe ingresar fecha fin o marcar Indefinido');
    if (!form.indefinido && form.fechaFin < form.fechaInicio) return toast.error('La fecha fin no puede ser anterior a la fecha inicio');
    if (form.especialistaIds.length === 0) return toast.error('Debe seleccionar al menos un especialista');
    onGuardar(form);
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center pt-10 pb-10 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg mx-4">
        <div className="flex items-center justify-between p-6 border-b">
          <h2 className="text-lg font-bold text-neutral-900">{editando ? 'Editar bloqueo grupal' : 'Nuevo bloqueo grupal'}</h2>
          <button onClick={onCerrar} aria-label="Cerrar" className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
        </div>
        <div className="p-6 space-y-5">
          <div>
            <label className={ETIQUETA}>Nombre <span className="text-danger-600">*</span></label>
            <TextoInput value={form.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} placeholder="Ej.: Capacitación mensual" className={CAMPO} />
          </div>
          <div>
            <label className={ETIQUETA}>Descripción / motivo (obligatorio para cancelar citas)</label>
            <TextoArea value={form.descripcion} onChange={(e) => cambiar({ descripcion: e.target.value })} rows={3} placeholder="Motivo del bloqueo (opcional)" className={`${CAMPO} resize-none`} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={ETIQUETA}>Fecha inicio <span className="text-danger-600">*</span></label>
              <input type="date" aria-label="Fecha inicio" value={form.fechaInicio} onChange={(e) => cambiar({ fechaInicio: e.target.value })} className={CAMPO} />
            </div>
            <div>
              <label className={ETIQUETA}>Fecha fin</label>
              <input type="date" aria-label="Fecha fin" value={form.indefinido ? '' : form.fechaFin} onChange={(e) => cambiar({ fechaFin: e.target.value })} disabled={form.indefinido} className={CAMPO} />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-neutral-600 cursor-pointer">
            <input type="checkbox" checked={form.indefinido} onChange={(e) => cambiar({ indefinido: e.target.checked, ...(e.target.checked ? { fechaFin: '' } : {}) })} className="rounded border-neutral-300 text-primary-600 focus:ring-primary-500" />
            Indefinido (sin fecha de fin)
          </label>
          <div>
            <label className={ETIQUETA}>Selección por especialidad</label>
            <div className="flex gap-2 mb-2">
              <select value={especialidad} onChange={(e) => elegirEspecialidad(e.target.value)} aria-label="Selección por especialidad" className={`${CAMPO} flex-1`}>
                <option value="">Todas las especialidades</option>
                {especialidades.map((esp) => <option key={esp} value={esp}>{esp}</option>)}
              </select>
              <button type="button" onClick={() => cambiar({ especialistaIds: [] })}
                className="h-10 px-3 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 transition-colors">
                Limpiar
              </button>
            </div>
            <p className="text-xs text-neutral-500 mb-2">Seleccione una especialidad para agregar todos sus especialistas, o elija individualmente.</p>
          </div>

          <div>
            <label className={ETIQUETA}>Especialistas <span className="text-danger-600">*</span></label>
            {seleccionados.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {seleccionados.map((e) => (
                  <span key={e.id} className="inline-flex items-center gap-1 px-2 py-0.5 bg-primary-50 text-primary-700 rounded-full text-xs font-medium">
                    {nombreVisible(datosDe(e))}
                    <button type="button" aria-label={`Quitar a ${nombreVisible(datosDe(e))}`} onClick={() => alternar(datosDe(e).id)} className="hover:text-primary-900"><X size={12} /></button>
                  </span>
                ))}
              </div>
            )}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={15} />
              <TextoInput type="text" placeholder="Buscar especialista..." value={busqueda}
                onChange={(e) => { setBusqueda(e.target.value); setAbierto(true); }}
                onFocus={() => setAbierto(true)}
                className={`${CAMPO} pl-9`} />
              {abierto && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setAbierto(false)} />
                  <div className="absolute z-20 mt-1 w-full bg-white border border-neutral-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                    {filtrados.length === 0 ? (
                      <div className="p-3 text-sm text-neutral-400 text-center">Sin resultados</div>
                    ) : filtrados.map((e) => (
                      <label key={e.id} className={cn('flex items-center gap-2 px-3 py-2 text-sm cursor-pointer transition-colors', elegido(e) ? 'bg-primary-50 text-primary-700' : 'hover:bg-neutral-50')}>
                        <input type="checkbox" checked={elegido(e)} onChange={() => alternar(datosDe(e).id)} className="rounded border-neutral-300 text-primary-600 focus:ring-primary-500" />
                        {nombreVisible(datosDe(e))}
                        <span className="ml-auto text-xs text-neutral-400">{datosDe(e).especialidad}</span>
                      </label>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 p-6 border-t">
          <button onClick={onCerrar} className="px-4 py-2 border border-neutral-300 rounded-lg text-sm hover:bg-neutral-50 transition-colors">Cancelar</button>
          <Button onClick={guardar} disabled={enviando}>{enviando ? 'Guardando...' : editando ? 'Actualizar bloqueo' : 'Crear bloqueo'}</Button>
        </div>
      </div>
    </div>
  );
}
