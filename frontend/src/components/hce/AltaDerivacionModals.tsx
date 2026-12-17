'use client';

import { useMemo, useState } from 'react';
import { useCarga } from '@/hooks/useCarga';
import { hceApi } from '@/lib/api-client';
import { toast } from 'sonner';
import { AlertTriangle, Loader2, Search, X } from 'lucide-react';
import { TextoArea, TextoInput } from '@/components/forms/CampoConContador';
import { contieneBusqueda } from '@/lib/busqueda-persona';
import { nombreVisible } from '@/lib/nombres-persona';

interface AltaPacienteModalProps {
  isOpen: boolean;
  pacienteId: string | null;
  especialidad?: string;
  onClose: () => void;
}

/** Cada apertura, o cambio de especialidad, empieza un alta nueva. */
export function AltaPacienteModal(props: AltaPacienteModalProps) {
  if (!props.isOpen) return null;
  return <FormularioAlta key={props.especialidad ?? ''} {...props} />;
}

function FormularioAlta({ pacienteId, especialidad, onClose }: AltaPacienteModalProps) {
  const [motivo, setMotivo] = useState('');
  const [observacion, setObservacion] = useState('');
  const [especialidadManual, setEspecialidadManual] = useState(especialidad || '');
  const [saving, setSaving] = useState(false);
  const [resultado, setResultado] = useState<any>(null);

  const confirmar = async () => {
    if (!pacienteId) return;
    if (!motivo.trim()) {
      toast.error('Indique el motivo del alta');
      return;
    }
    if (!especialidadManual.trim()) {
      toast.error('Indique la especialidad del alta');
      return;
    }
    setSaving(true);
    try {
      const res = await hceApi.darAlta(pacienteId, {
        motivo: motivo.trim(),
        observacion: observacion.trim() || undefined,
        especialidad: especialidadManual.trim(),
      });
      setResultado(res);
      toast.success(`Alta registrada. Citas canceladas: ${res.citasCanceladas ?? 0}`);
    } catch (e: any) {
      toast.error(e.message || 'No se pudo registrar el alta');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="hce-modal hce-textos-compactos">
      <div className="hce-dialogo" role="dialog" aria-label="Alta por especialidad">
        <div className="hce-dialogo-cabecera">
          <div>
            <h2 className="text-lg font-bold text-neutral-900">Alta por especialidad</h2>
            <p className="text-xs text-neutral-500">Se cancelarán y liberarán las citas futuras de esta especialidad.</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
        </div>

        {resultado ? (
          <div className="hce-dialogo-cuerpo space-y-2">
            <div className="aviso aviso-exito p-4 text-sm">
              <p className="font-semibold">Alta registrada correctamente.</p>
              <p className="mt-1">Especialidad: {resultado.especialidad}</p>
              <p>Citas futuras canceladas y liberadas: {resultado.citasCanceladas ?? 0}</p>
              <p className="mt-2 text-xs text-success-700">Las demás especialidades no fueron afectadas. El paciente puede volver a agendar en esta especialidad si es necesario.</p>
            </div>
            <div className="flex justify-end">
              <button onClick={onClose} className="px-4 py-2 bg-primary-800 text-white rounded-lg text-sm">Cerrar</button>
            </div>
          </div>
        ) : (
          <>
            <div className="hce-dialogo-cuerpo space-y-2">
              <div className="aviso aviso-advertencia p-3 text-xs flex gap-2">
                <AlertTriangle size={16} className="shrink-0 mt-0.5" />
                <span>El alta solo afecta a la especialidad seleccionada. No bloquea al paciente ni modifica otras especialidades.</span>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-500 mb-1">Especialidad *</label>
                <TextoInput
                  value={especialidadManual}
                  onChange={(e) => setEspecialidadManual(e.target.value)}
                  disabled={!!especialidad}
                  className="w-full border rounded-lg px-3 py-2 text-sm disabled:bg-neutral-50"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-500 mb-1">Motivo del alta *</label>
                <TextoInput value={motivo} onChange={(e) => setMotivo(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Ej. alta terapéutica, traslado, resolución del cuadro" />
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-500 mb-1">Observación</label>
                <TextoArea value={observacion} onChange={(e) => setObservacion(e.target.value)} rows={2} className="w-full border rounded-lg px-3 py-2 text-sm" />
              </div>
            </div>

            <div className="hce-dialogo-pie">
              <button onClick={onClose} className="px-4 py-2 border rounded-lg text-sm">Cancelar</button>
              <button onClick={confirmar} disabled={saving} className="px-4 py-2 bg-danger-600 text-white rounded-lg text-sm flex items-center gap-1 hover:bg-danger-700 disabled:opacity-50">
                {saving && <Loader2 size={14} className="animate-spin" />}
                {saving ? 'Procesando...' : 'Confirmar alta'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

interface DerivacionModalProps {
  isOpen: boolean;
  pacienteId: string | null;
  consultaId: string | null;
  especialistaOrigenId?: string;
  onClose: () => void;
  onCreated?: () => void;
}

const SIN_ESPECIALISTAS: any[] = [];

/** Cada apertura empieza una derivación nueva y vuelve a consultar los especialistas. */
export function DerivacionModal(props: DerivacionModalProps) {
  if (!props.isOpen) return null;
  return <FormularioDerivacion {...props} />;
}

function FormularioDerivacion({ pacienteId, consultaId, especialistaOrigenId, onClose, onCreated }: DerivacionModalProps) {
  const { datos, cargando } = useCarga('especialistas-derivacion', () => hceApi.getEspecialistasDerivacion());
  const especialistas: any[] = Array.isArray(datos) ? datos : SIN_ESPECIALISTAS;
  const [seleccionados, setSeleccionados] = useState<string[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [motivo, setMotivo] = useState('');
  const [prioridad, setPrioridad] = useState<'BAJA' | 'MEDIA' | 'ALTA'>('MEDIA');
  const [observacion, setObservacion] = useState('');
  const [saving, setSaving] = useState(false);

  const filtrados = useMemo(() => {
    const q = busqueda.trim();
    return especialistas
      .filter((e) => e?.id && e.id !== especialistaOrigenId)
      .filter((e) => {
        if (!q) return true;
        return contieneBusqueda(`${nombreVisible(e)} ${e.especialidad}`, q);
      });
  }, [especialistas, busqueda, especialistaOrigenId]);

  const agrupados = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const e of filtrados) {
      const esp = e.especialidad || 'Otra';
      if (!map.has(esp)) map.set(esp, []);
      map.get(esp)!.push(e);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [filtrados]);

  const toggle = (id: string) => {
    setSeleccionados((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  const enviar = async () => {
    if (!pacienteId) return;
    if (seleccionados.length === 0) {
      toast.error('Seleccione al menos un especialista.');
      return;
    }
    if (!motivo.trim()) {
      toast.error('Indique el motivo de la derivación');
      return;
    }
    setSaving(true);
    try {
      await hceApi.crearDerivacion({
        pacienteId,
        consultaId: consultaId || undefined,
        motivo: motivo.trim(),
        prioridad,
        observacion: observacion.trim() || undefined,
        especialistaIds: seleccionados,
      });
      toast.success('Se envió la derivación.');
      onCreated?.();
      onClose();
    } catch (e: any) {
      toast.error(e.message || 'No se pudo crear la derivación');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="hce-modal hce-textos-compactos">
      <div className="hce-dialogo" role="dialog" aria-label="Derivar paciente">
        <div className="hce-dialogo-cabecera">
          <div>
            <h2 className="text-lg font-bold text-neutral-900">Derivar paciente</h2>
             <p className="text-xs text-neutral-500">Seleccione uno o varios especialistas. Solo las personas seleccionadas recibirán la notificación.</p>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
        </div>

        <div className="hce-dialogo-cuerpo space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-neutral-500 mb-1">Prioridad</label>
              <select value={prioridad} onChange={(e) => setPrioridad(e.target.value as any)} className="w-full border rounded-lg px-3 py-2 text-sm">
                <option value="BAJA">Baja</option>
                <option value="MEDIA">Media</option>
                <option value="ALTA">Alta</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-neutral-500 mb-1">Motivo *</label>
              <TextoInput value={motivo} onChange={(e) => setMotivo(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm" placeholder="Motivo de la derivación" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-neutral-500 mb-1">Observación</label>
            <TextoArea value={observacion} onChange={(e) => setObservacion(e.target.value)} rows={2} className="w-full border rounded-lg px-3 py-2 text-sm" />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-medium text-neutral-500">Especialistas destino *</label>
               <span className="text-xs text-primary-600 font-medium">Seleccionados: {seleccionados.length}</span>
            </div>
            <div className="relative mb-2">
              <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-neutral-400" />
              <TextoInput value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar especialista o especialidad..." className="w-full pl-8 border rounded-lg px-3 py-2 text-sm" />
            </div>
            {cargando ? (
              <p className="text-sm text-neutral-400">Cargando especialistas...</p>
            ) : agrupados.length === 0 ? (
              <p className="text-sm text-neutral-400">No hay especialistas disponibles.</p>
            ) : (
              <div className="border rounded-xl max-h-64 overflow-y-auto p-2 space-y-3">
                {agrupados.map(([especialidad, lista]) => (
                  <div key={especialidad}>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400 mb-1">{especialidad}</p>
                    <div className="space-y-1">
                      {lista.map((e) => {
                        const checked = seleccionados.includes(e.id);
                        return (
                          <label key={e.id} className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer text-sm ${checked ? 'bg-primary-50' : 'hover:bg-neutral-50'}`}>
                            <input type="checkbox" checked={checked} onChange={() => toggle(e.id)} />
                            <span className="flex-1">{nombreVisible(e)}</span>
                            <span className="text-[11px] text-neutral-400">{e.sede || ''}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="hce-dialogo-pie">
          <button onClick={onClose} className="px-4 py-2 border rounded-lg text-sm">Cancelar</button>
          <button onClick={enviar} disabled={saving} className="px-4 py-2 bg-primary-800 text-white rounded-lg text-sm flex items-center gap-1 hover:bg-primary-900 disabled:opacity-50">
            {saving && <Loader2 size={14} className="animate-spin" />}
            {saving ? 'Enviando...' : 'Enviar derivación'}
          </button>
        </div>
      </div>
    </div>
  );
}
