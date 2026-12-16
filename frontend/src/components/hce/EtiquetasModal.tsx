'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useCarga } from '@/hooks/useCarga';
import { toast } from 'sonner';
import { ArrowLeft, ArrowRight, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import { hceApi } from '@/lib/api-client';
import { TextoInput } from '@/components/forms/CampoConContador';
import { ETIQUETAS_DEFAULT, etiquetaOpcionFuncional } from './modulos-funcionales.helpers';

type Campo = { name: string; label: string };
const SIN_CAMPOS: Campo[] = [];

const CATALOGOS: Record<string, Campo[]> = {
  ocupacion_escolaridad: [
    { name: 'ocupacion_etiquetas', label: 'Ocupación' },
    { name: 'escolaridad_etiquetas', label: 'Escolaridad' },
  ],
  actividad_funcional: [
    { name: 'actividades_vida_diaria', label: 'Actividades de la vida diaria' },
    { name: 'actividades_instrumentales', label: 'Actividades instrumentales' },
  ],
  ocupacion_escolaridad_nino: [
    { name: 'ocupacion_etiquetas', label: 'Ocupación' },
    { name: 'escolaridad_etiquetas', label: 'Escolaridad' },
  ],
  actividad_funcional_nino: [
    { name: 'actividades_vida_diaria', label: 'Actividades de la vida diaria' },
    { name: 'actividades_instrumentales', label: 'Actividades instrumentales' },
  ],
};

const DEFAULTS: Record<string, string[]> = {
  'ocupacion_escolaridad.ocupacion_etiquetas': ETIQUETAS_DEFAULT.ocupacionEtiquetas,
  'ocupacion_escolaridad.escolaridad_etiquetas': ETIQUETAS_DEFAULT.escolaridadEtiquetas,
  'actividad_funcional.actividades_vida_diaria': ['Baño', 'Vestirse', 'Alimentación', 'Movilidad', 'Higiene personal', 'Continencia'],
  'actividad_funcional.actividades_instrumentales': ['Compras', 'Cocina', 'Manejo de dinero', 'Transporte', 'Medicamentos', 'Limpieza', 'Teléfono'],
  'ocupacion_escolaridad_nino.ocupacion_etiquetas': ETIQUETAS_DEFAULT.ocupacionEtiquetas,
  'ocupacion_escolaridad_nino.escolaridad_etiquetas': ETIQUETAS_DEFAULT.escolaridadEtiquetas,
  'actividad_funcional_nino.actividades_vida_diaria': ['Baño', 'Vestirse', 'Alimentación', 'Movilidad', 'Higiene personal', 'Continencia'],
  'actividad_funcional_nino.actividades_instrumentales': ['Compras', 'Cocina', 'Manejo de dinero', 'Transporte', 'Medicamentos', 'Limpieza', 'Teléfono'],
};

const NOMBRES_MODULO: Record<string, string> = {
  ocupacion_escolaridad: 'Ocupación y escolaridad',
  ocupacion_escolaridad_nino: 'Ocupación y escolaridad infantil',
  actividad_funcional: 'Actividad funcional',
  actividad_funcional_nino: 'Actividad funcional infantil',
};

interface Props {
  isOpen: boolean;
  especialidad: string;
  formName: string;
  onClose: () => void;
}

function configuracionPorDefecto(formName: string, campos: Campo[]) {
  const opciones: Record<string, string[]> = {};
  const fields = campos.map((c) => {
    const options = DEFAULTS[`${formName}.${c.name}`] ?? [];
    opciones[c.name] = options;
    return { name: c.name, label: c.label, type: 'chips', required: false, options };
  });
  return { config: { fields } as any, opciones };
}

/** Configuración guardada de la especialidad; si no existe o falla, la predeterminada. */
async function cargarConfiguracion(especialidad: string, formName: string, campos: Campo[]) {
  try {
    const cfg: any = await hceApi.getFormsConfig(especialidad);
    const form = cfg?.[formName];
    if (!form?.fields) return configuracionPorDefecto(formName, campos);
    const opciones: Record<string, string[]> = {};
    for (const c of campos) {
      const field = form.fields.find((f: any) => f.name === c.name);
      opciones[c.name] = Array.isArray(field?.options) ? field.options.map(String) : (DEFAULTS[`${formName}.${c.name}`] ?? []);
    }
    return { config: form, opciones };
  } catch {
    return configuracionPorDefecto(formName, campos);
  }
}

/** Cada apertura, o cambio de módulo, vuelve a la lista de categorías con la configuración guardada. */
export function EtiquetasModal(props: Props) {
  if (!props.isOpen) return null;
  return <EditorEtiquetas key={`${props.especialidad}|${props.formName}`} {...props} />;
}

function EditorEtiquetas({ especialidad, formName, onClose }: Props) {
  const campos = CATALOGOS[formName] ?? SIN_CAMPOS;
  const [config, setConfig] = useState<any>(null);
  const [opciones, setOpciones] = useState<Record<string, string[]>>({});
  const [categoria, setCategoria] = useState<string | null>(null);
  const [nueva, setNueva] = useState('');
  const [nuevaError, setNuevaError] = useState('');
  const [editando, setEditando] = useState<number | null>(null);
  const [editValor, setEditValor] = useState('');
  const [editError, setEditError] = useState('');
  const [saving, setSaving] = useState(false);
  const { cargando: loading } = useCarga(`etiquetas:${especialidad}|${formName}`,
    () => cargarConfiguracion(especialidad, formName, campos),
    { alCargar: (cargada) => { setConfig(cargada.config); setOpciones(cargada.opciones); } });

  const campoActual = campos.find((c) => c.name === categoria);
  const lista = categoria ? (opciones[categoria] ?? []) : [];

  const abrirCategoria = (name: string) => {
    setCategoria(name);
    setNueva('');
    setNuevaError('');
    setEditando(null);
    setEditError('');
  };

  const volver = () => {
    setCategoria(null);
    setNueva('');
    setNuevaError('');
    setEditando(null);
    setEditError('');
  };

  const agregar = () => {
    const valor = nueva.trim();
    if (!valor) {
      setNuevaError('Escriba una opción antes de agregarla.');
      return;
    }
    if (lista.includes(valor)) {
      setNuevaError('Esa opción ya existe.');
      return;
    }
    setNuevaError('');
    if (categoria) setOpciones((prev) => ({ ...prev, [categoria]: [valor, ...lista] }));
    setNueva('');
  };

  const eliminar = (idx: number) => {
    if (!categoria) return;
    setOpciones((prev) => ({ ...prev, [categoria]: (prev[categoria] ?? []).filter((_, i) => i !== idx) }));
    if (editando === idx) { setEditando(null); setEditError(''); }
  };

  const iniciarEdicion = (idx: number) => {
    setEditando(idx);
    setEditValor(lista[idx] ?? '');
    setEditError('');
  };

  const guardarEdicion = (idx: number) => {
    if (!categoria) return;
    const valor = editValor.trim();
    if (!valor) {
      setEditError('La opción no puede quedar vacía.');
      return;
    }
    if (lista.some((v, i) => i !== idx && v === valor)) {
      setEditError('Esa opción ya existe.');
      return;
    }
    setEditError('');
    setOpciones((prev) => ({ ...prev, [categoria]: (prev[categoria] ?? []).map((v, i) => i === idx ? valor : v) }));
    setEditando(null);
  };

  const guardar = async () => {
    if (!categoria || !config) return;
    setSaving(true);
    try {
      const form = JSON.parse(JSON.stringify(config));
      let field = (form.fields ?? []).find((f: any) => f.name === categoria);
      if (!field) {
        field = { name: categoria, label: campoActual?.label ?? categoria, type: 'chips', required: false };
        form.fields = [...(form.fields ?? []), field];
      }
      field.options = lista;
      await hceApi.saveFormConfig({
        especialidad,
        formName,
        config: form,
        habilitado: true,
        orden: 0,
      } as any);
      setConfig(form);
      toast.success(`Opciones guardadas: ${campoActual?.label}`);
      volver();
    } catch (e: any) {
      toast.error(e.message || 'No se pudieron guardar las opciones');
    } finally { setSaving(false); }
  };

  return (
    <div className="hce-modal" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="hce-dialogo" role="dialog" aria-label="Etiquetas de módulos funcionales">
        <div className="hce-dialogo-cabecera">
          <div>
            <h2 className="text-base font-bold text-neutral-900">Etiquetas de los módulos funcionales</h2>
            <p className="text-xs text-neutral-500">{especialidad} · {NOMBRES_MODULO[formName] ?? 'Módulo funcional'}</p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-neutral-400 hover:text-neutral-700" title="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="hce-dialogo-cuerpo">
          {loading ? (
            <p className="text-sm text-neutral-400">Cargando opciones…</p>
          ) : !categoria ? (
            <div className="space-y-3">
              <p className="text-xs text-neutral-500">Seleccione la categoría de etiquetas que desea editar.</p>
              <div className="grid sm:grid-cols-2 gap-3">
                {campos.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => abrirCategoria(c.name)}
                    className="flex items-center justify-between rounded-xl border border-neutral-200 p-4 text-left hover:border-primary-400 hover:bg-primary-50/40 transition-colors"
                  >
                    <div>
                      <p className="text-sm font-semibold text-neutral-800">{c.label}</p>
                      <p className="text-xs text-neutral-500">Opciones: {(opciones[c.name] ?? []).length}</p>
                    </div>
                    <ArrowRight size={16} className="text-primary-600" />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <button type="button" onClick={volver} className="inline-flex items-center gap-1 text-xs text-primary-600 hover:text-primary-700">
                  <ArrowLeft size={14} /> Volver
                </button>
                <span className="text-neutral-300">/</span>
                <h3 className="text-sm font-semibold text-neutral-800">{campoActual?.label}</h3>
              </div>

              <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 space-y-2">
                {lista.length === 0 && <p className="text-xs text-neutral-400">No hay opciones. Agregue la primera.</p>}
                {lista.map((op, idx) => (
                  <div key={`${op}-${idx}`} className="flex flex-col gap-1">
                    <div className="flex items-center gap-2 rounded-lg border border-neutral-100 bg-white px-3 py-2">
                      {editando === idx ? (
                        <TextoInput
                          autoFocus
                          value={editValor}
                          onChange={(e) => { setEditValor(e.target.value); if (editError) setEditError(''); }}
                          onKeyDown={(e) => { if (e.key === 'Enter') guardarEdicion(idx); if (e.key === 'Escape') { setEditando(null); setEditError(''); } }}
                          className={`flex-1 rounded border px-2 py-1 text-sm ${editError ? 'border-danger-400 focus:ring-danger-300' : 'border-primary-300'}`}
                        />
                      ) : (
                        <span className="flex-1 text-sm text-neutral-700">{etiquetaOpcionFuncional(op)}</span>
                      )}
                      {editando === idx ? (
                        <>
                          <button type="button" onClick={() => guardarEdicion(idx)} className="p-1 text-success-600 hover:bg-success-50" title="Guardar opción"><Save size={14} /></button>
                          <button type="button" onClick={() => { setEditando(null); setEditError(''); }} className="p-1 text-neutral-400 hover:bg-neutral-100" title="Cancelar"><X size={14} /></button>
                        </>
                      ) : (
                        <>
                          <button type="button" onClick={() => iniciarEdicion(idx)} className="p-1 text-neutral-500 hover:bg-primary-50 hover:text-primary-600" title="Editar"><Pencil size={14} /></button>
                          <button type="button" onClick={() => eliminar(idx)} className="p-1 text-danger-600 hover:bg-danger-50" title="Eliminar"><Trash2 size={14} /></button>
                        </>
                      )}
                    </div>
                    {editando === idx && editError && (
                      <p className="text-xs text-danger-600 pl-1">{editError}</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <div className="flex gap-2">
                  <TextoInput
                    value={nueva}
                    onChange={(e) => { setNueva(e.target.value); if (nuevaError) setNuevaError(''); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') agregar(); }}
                    placeholder="Nueva opción"
                    className={`flex-1 rounded-lg border px-3 py-2 text-sm ${nuevaError ? 'border-danger-400 focus:ring-danger-300' : 'border-neutral-200'}`}
                  />
                  <Button type="button" variant="outline" onClick={agregar} icon={<Plus size={14} />}>Agregar</Button>
                </div>
                {nuevaError && <p className="text-xs text-danger-600 pl-1">{nuevaError}</p>}
              </div>

              <div className="flex justify-end gap-2 border-t pt-4">
                <Button type="button" variant="ghost" onClick={volver}>Volver a las categorías</Button>
                <Button type="button" onClick={guardar} disabled={saving} icon={<Save size={14} />}>
                  {saving ? 'Guardando...' : 'Guardar'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
