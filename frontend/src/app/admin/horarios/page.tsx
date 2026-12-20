'use client';

import { useEffect, useEffectEvent, useState, useCallback, useMemo, useRef } from 'react'; import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { useCarga } from '@/hooks/useCarga';
import { horariosApi, especialistasApi, feriadosApi, especialidadesApi, sedesApi } from '@/lib/api-client';
import { cantidadConUnidad, cn, DIAS_SEMANA } from '@/lib/utils'; import { confirmar } from '@/components/ui/confirmar';
import { Button } from '@/components/ui/button';
import { PaginaAdminCompacta } from '../components/PaginaAdminCompacta'; import { AvisoEstadoEspecialista, sufijoEstado } from '../components/EstadoEspecialista';
import { campoFiltro, focoFiltro, PanelFiltrosCompacto, SelectorFiltro } from '../components/PanelFiltrosCompacto';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, X, CalendarX, ChevronDown, ToggleLeft, CircleAlert } from 'lucide-react';
import { SearchableSelect } from '@/components/shared/SearchableSelect';
import { validateRequired, validateTimeOrder } from '@/lib/validators';
import { DURACION_CITA_MINUTOS, minutosEntreHoras } from '@/lib/duracion-cita';
import { TextoArea, TextoInput } from '@/components/forms/CampoConContador'; import { nombreVisible } from '@/lib/nombres-persona';
import { useFeriadoConCitas } from '../hooks/use-feriado-con-citas';
const diasHorario = [1, 2, 3, 4, 5, 6, 0];
const SIN_BLOQUES: any[] = [];

interface BloqueForm {
  diaSemana: number;
  horaInicio: string;
  horaFin: string;
  duracionMinutos: number;
  observaciones: string;
}

const emptyBloque: BloqueForm = {
  diaSemana: 1,
  horaInicio: '08:00',
  horaFin: '17:00',
  duracionMinutos: DURACION_CITA_MINUTOS,
  observaciones: '',
};

export default function HorariosPage() {
  const [especialistas, setEspecialistas] = useState<any[]>([]);
  const [especialidades, setEspecialidades] = useState<any[]>([]);
  const [sedes, setSedes] = useState<any[]>([]);
  const [especialistaId, setEspecialistaId] = useState('');
  const { datos: bloquesCargados, recargar: loadBloques } = useCarga<any[]>(especialistaId ? `bloques:${especialistaId}` : null,
    () => horariosApi.getByEspecialista(especialistaId, true), { conservarAnteriores: true, alError: (e) => toast.error(e.message) });
  const bloques = bloquesCargados ?? SIN_BLOQUES;
  const [feriados, setFeriados] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [editingBloqueId, setEditingBloqueId] = useState<string | null>(null);
  const [form, setForm] = useState<BloqueForm>(emptyBloque);
  const [showFeriadoForm, setShowFeriadoForm] = useState(false);
  const [editingFeriadoId, setEditingFeriadoId] = useState<string | null>(null);
  const [feriadoForm, setFeriadoForm] = useState({ fecha: '', nombre: '' });
  const [bloqueErrors, setBloqueErrors] = useState<Record<string, string>>({});
  const [bloqueTouched, setBloqueTouched] = useState<Record<string, boolean>>({});
  const [filterEspecialidad, setFilterEspecialidad] = useState('');
  const [filterEstado, setFilterEstado] = useState('');
  const [filterSede, setFilterSede] = useState('');
  const [showFeriados, setShowFeriados] = useState(false);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ dia: number; hora: number } | null>(null);
  const dragEndRef = useRef<{ dia: number; hora: number } | null>(null);
  const [selectedRange, setSelectedRange] = useState<{ dia: number; horaInicio: number; horaFin: number } | null>(null);

  useEffect(() => {
    Promise.all([
      especialistasApi.getAll(),
      feriadosApi.getAll(),
      especialidadesApi.getAll(true),
      sedesApi.getAll(true),
    ])
      .then(([esps, fers, espcs, sds]) => {
        setEspecialistas(esps);
        setFeriados(fers);
        setEspecialidades(espcs);
        setSedes(sds);
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, []);

  const loadFeriados = () => {
    feriadosApi.getAll()
      .then(setFeriados)
      .catch((e) => toast.error(e.message));
  };

  const especialistasFiltered = useMemo(() => especialistas.filter((e) => {
    const esp = e.especialista || e;
    const matchesEspecialidad = !filterEspecialidad || esp.especialidad === filterEspecialidad;
    const matchesEstado = !filterEstado || esp.estado === filterEstado;
    const matchesSede = !filterSede || esp.sede === filterSede;
    return matchesEspecialidad && matchesEstado && matchesSede;
  }), [especialistas, filterEspecialidad, filterEstado, filterSede]);

  const searchableOptions = useMemo(() => especialistasFiltered.map((e) => {
    const esp = e.especialista || e;
    const idInfo = esp.numeroIdentificacion ? ` · ${esp.tipoIdentificacion === 'PASAPORTE' ? 'Pas: ' : 'Céd: '}${esp.numeroIdentificacion}` : '';
    return {
      value: esp.id || '',
      label: `${nombreVisible(esp)}${idInfo} · ${esp.especialidad || ''}${sufijoEstado(esp.estado)}`,
      filterKey: `${esp.numeroIdentificacion || ''} ${e.email || ''} ${e.emailInstitucional || ''} ${e.emailPersonal || ''} ${esp.emailInstitucional || ''} ${esp.emailPersonal || ''}`,
    };
  }), [especialistasFiltered]);

  const openCreate = (dia: number, horaInicio?: string, horaFinParam?: string) => {
    setEditingBloqueId(null);
    const startHora = horaInicio ?? emptyBloque.horaInicio;
    const [h] = startHora.split(':').map(Number);
    const endHora = horaFinParam ?? `${String(Math.min(h + 1, 23)).padStart(2, '0')}:00`;
    setForm({
      ...emptyBloque,
      diaSemana: dia,
      horaInicio: startHora,
      horaFin: endHora,
    });
    setShowForm(true);
  };

  // Al soltar el ratón tras arrastrar sobre la cuadrícula se abre el formulario con ese rango.
  const alSoltarRaton = useEffectEvent(() => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    const start = dragStartRef.current;
    const end = dragEndRef.current;
    dragStartRef.current = null;
    dragEndRef.current = null;
    setSelectedRange(null);
    if (!start || !end || start.dia !== end.dia) return;
    const horaInicio = Math.min(start.hora, end.hora);
    const horaFin = Math.max(start.hora, end.hora) + 1;
    if (horaFin - horaInicio >= 1) {
      const startStr = `${String(horaInicio).padStart(2, '0')}:00`;
      const endStr = horaFin <= 23 ? `${String(horaFin).padStart(2, '0')}:00` : '23:59';
      openCreate(start.dia, startStr, endStr);
    }
  });

  useEffect(() => {
    const handleMouseUp = () => alSoltarRaton();
    window.addEventListener('mouseup', handleMouseUp);
    return () => window.removeEventListener('mouseup', handleMouseUp);
  }, []);

  const openEdit = (bloque: any) => {
    setEditingBloqueId(bloque.id);
    setForm({
      diaSemana: bloque.diaSemana,
      horaInicio: bloque.horaInicio,
      horaFin: bloque.horaFin,
      duracionMinutos: DURACION_CITA_MINUTOS,
      observaciones: bloque.observaciones || '',
    });
    setShowForm(true);
  };

  const validateBloque = useCallback((name: string, value: any, formData: BloqueForm) => {
    let err = '';
    switch (name) {
      case 'horaInicio':
      case 'horaFin':
        err = validateRequired(String(value), name === 'horaInicio' ? 'Hora inicio' : 'Hora fin').message;
        if (!err && formData.horaInicio && formData.horaFin) {
          err = validateTimeOrder(formData.horaInicio, formData.horaFin, 'Horario').message;
          if (!err && minutosEntreHoras(formData.horaInicio, formData.horaFin) < DURACION_CITA_MINUTOS) {
            err = 'El bloque debe durar al menos una hora';
          }
        }
        break;
      case 'diaSemana':
        err = validateRequired(String(value), 'Día de la semana').message;
        break;
    }
    setBloqueErrors((prev) => ({ ...prev, [name]: err }));
    return err;
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const target = e.target;
    let value: any = target.type === 'checkbox' ? (target as HTMLInputElement).checked : target.value;
    if (target.type === 'number') value = Number(value);
    const newForm = { ...form, [target.name]: value };
    setForm(newForm);
    if (bloqueTouched[target.name]) {
      validateBloque(target.name, value, newForm);
    }
  };

  const handleBlur = (name: string, value: any) => {
    setBloqueTouched((prev) => ({ ...prev, [name]: true }));
    validateBloque(name, value, form);
  };

  const handleSave = async () => {
    const errs: Record<string, string> = {};
    const allTouched: Record<string, boolean> = { diaSemana: true, horaInicio: true, horaFin: true };
    let hasError = false;
    Object.keys(allTouched).forEach((key) => {
      const err = validateBloque(key, (form as any)[key], form);
      if (err) { errs[key] = err; hasError = true; }
    });
    setBloqueTouched((prev) => ({ ...prev, ...allTouched }));
    setBloqueErrors((prev) => ({ ...prev, ...errs }));
    if (hasError) { toast.error('Corrija los errores antes de guardar (ISO 9001)'); return; }

    setSaving(true);
    try {
      if (editingBloqueId) {
        await horariosApi.update(editingBloqueId, { ...form, especialistaId });
        toast.success('Bloque actualizado');
      } else {
        const [hIni] = form.horaInicio.split(':').map(Number); const [hFin] = form.horaFin.split(':').map(Number); for (let h = hIni; h < hFin; h += 1) { await horariosApi.create({ ...form, horaInicio: `${String(h).padStart(2, '0')}:00`, horaFin: `${String(h + 1).padStart(2, '0')}:00`, especialistaId }); }
        toast.success('Bloque creado');
      }
      setShowForm(false);
      loadBloques();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!await confirmar({ titulo: '¿Eliminar este bloque de horario?', mensaje: 'Esta acción no se puede deshacer.', confirmar: 'Eliminar', peligro: true })) return;
    try {
      await horariosApi.remove(id);
      toast.success('Bloque eliminado');
      loadBloques();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const handleFeriadoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFeriadoForm({ ...feriadoForm, [e.target.name]: e.target.value });
  };

  const openCreateFeriado = () => {
    setEditingFeriadoId(null);
    setFeriadoForm({ fecha: '', nombre: '' });
    setShowFeriadoForm(true);
  };

  const openEditFeriado = (f: any) => {
    setEditingFeriadoId(f.id);
    const d = new Date(f.fecha);
    const fechaStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    setFeriadoForm({ fecha: fechaStr, nombre: f.nombre });
    setShowFeriadoForm(true);
  };

  const { guardarFeriado, dialogoCitas } = useFeriadoConCitas();

  const handleSaveFeriado = async () => {
    setSaving(true);
    await guardarFeriado(feriadoForm.fecha, async (resolucion) => {
      if (editingFeriadoId) await feriadosApi.update(editingFeriadoId, { ...feriadoForm, ...resolucion });
      else await feriadosApi.create({ ...feriadoForm, ...resolucion });
      toast.success(editingFeriadoId ? 'Feriado actualizado' : 'Feriado creado');
      setShowFeriadoForm(false);
      loadFeriados();
    });
    setSaving(false);
  };

  const handleDeleteFeriado = async (id: string) => {
    if (!await confirmar({ titulo: '¿Eliminar este feriado?', mensaje: 'Los días dejarán de bloquearse en la agenda.', confirmar: 'Eliminar', peligro: true })) return;
    try {
      await feriadosApi.remove(id);
      toast.success('Feriado eliminado');
      loadFeriados();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const toggleFeriado = (f: any) => guardarFeriado(String(f.fecha).slice(0, 10), async (resolucion) => {
    await feriadosApi.update(f.id, { ...resolucion, activo: !f.activo });
    toast.success(f.activo ? 'Feriado deshabilitado' : 'Feriado habilitado');
    loadFeriados();
  });

  const blockedCells = useMemo(() => {
    const set = new Set<string>();
    bloques.forEach((b) => {
      const [hIni] = b.horaInicio.split(':').map(Number);
      const [hFin] = b.horaFin.split(':').map(Number);
      for (let h = hIni; h < hFin; h++) {
        set.add(`${b.diaSemana}-${h}`);
      }
    });
    return set;
  }, [bloques]);

  const isCellBlocked = (dia: number, hora: number) => blockedCells.has(`${dia}-${hora}`);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500" />
      </div>
    );
  }

  return (
    <PaginaAdminCompacta titulo="Horarios" descripcion="Gestión de horarios semanales por especialista">
      <PanelFiltrosCompacto>
        <div className="grid gap-x-3 gap-y-2 [@container(min-width:19rem)]:grid-cols-2 [@container(min-width:43rem)]:grid-cols-[2fr_1fr_1fr_1fr]">
          <div className={campoFiltro}>
            <span>Especialista</span>
            <SearchableSelect compacto ariaLabel="Especialista" value={especialistaId} onChange={setEspecialistaId}
              options={searchableOptions} placeholder="Buscar especialista" />
          </div>
          <SelectorFiltro etiqueta="Especialidad" value={filterEspecialidad} onChange={setFilterEspecialidad}>
            <option value="">Todas</option>
            {especialidades.map(({ id, nombre }) => <option key={id} value={nombre}>{nombre}</option>)}
          </SelectorFiltro>
          <SelectorFiltro etiqueta="Estado" value={filterEstado} onChange={setFilterEstado}>
            <option value="">Todos</option>
            <option value="HABILITADO">Habilitado</option>
            <option value="DESHABILITADO">Deshabilitado</option>
            <option value="SUSPENDIDO_TEMPORAL">Suspendido</option>
          </SelectorFiltro>
          <SelectorFiltro etiqueta="Sede" value={filterSede} onChange={setFilterSede}>
            <option value="">Todas</option>
            {sedes.map(({ id, nombre }) => <option key={id} value={nombre}>{nombre}</option>)}
          </SelectorFiltro>
        </div>
      </PanelFiltrosCompacto>
      <AvisoEstadoEspecialista especialistas={especialistas} especialistaId={especialistaId} />
      {!especialistaId ? (
        <p role="status" className="rounded-xl border border-neutral-200 bg-white p-4 text-center text-sm text-neutral-700 shadow-sm">
          Seleccione un especialista para ver y editar sus horarios
        </p>
      ) : (
        <section className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm" aria-label="Resultados de horarios">
          <div role="region" aria-label="Cuadrícula semanal" tabIndex={0} className={cn('overflow-x-auto', focoFiltro, 'focus-visible:-outline-offset-2')}>
            <table aria-label="Horario semanal" className="w-full min-w-176 table-fixed text-sm">
              <thead>
                <tr className="bg-neutral-50 text-left text-xs font-semibold text-neutral-900">
                  <th scope="col" className="w-16 border-b border-neutral-200 px-2 py-1.5">Hora</th>
                  {diasHorario.map((dia) => (
                    <th key={dia} scope="col" className="border-b border-l border-neutral-200 px-2 py-1">
                      <div className="flex items-center justify-between gap-1">
                        <span>{DIAS_SEMANA[dia]}</span>
                        <button
                          type="button" onClick={() => openCreate(dia)} aria-label={`Agregar bloque el ${DIAS_SEMANA[dia].toLowerCase()}`}
                          className={cn('grid size-7 shrink-0 place-items-center rounded text-primary-800 hover:bg-primary-50', focoFiltro)}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 12 }, (_, i) => {
                  const hora = `${String(i + 7).padStart(2, '0')}:00`;
                  const hHora = i + 7;
                  return (
                    <tr key={hora}>
                      <th scope="row" className="border-b border-neutral-200 px-2 py-1.5 text-left text-xs font-medium tabular-nums text-neutral-700">{hora}</th>
                      {diasHorario.map((dia) => {
                        if (isCellBlocked(dia, hHora)) {
                          const block = bloques.find((b) => {
                            if (b.diaSemana !== dia) return false;
                            const [hIni] = b.horaInicio.split(':').map(Number);
                            const [hFin] = b.horaFin.split(':').map(Number);
                            return hIni <= hHora && hFin > hHora;
                          });
                          if (!block) {
                            return <td key={dia} className="border-b border-l border-neutral-200 bg-primary-50/40 p-0.5" />;
                          }
                          const [hIni] = block.horaInicio.split(':').map(Number);
                          const isStart = hIni === hHora;
                          return (
                            <td key={dia} className="border-b border-l border-neutral-200 bg-primary-50/40 p-0.5 align-top">
                              <div className="rounded-md border border-primary-200 bg-primary-50 px-1.5 py-1 text-xs">
                                {isStart ? (
                                  <>
                                    <div className="flex flex-wrap items-center justify-between gap-x-1">
                                      <span className="whitespace-nowrap font-medium tabular-nums text-primary-900">
                                        {hora} - {String(hHora + 1).padStart(2, '0')}:00
                                      </span>
                                      <div className="flex gap-0.5">
                                        <button type="button" aria-label="Editar bloque" onClick={() => openEdit(block)}
                                          className="grid size-6 place-items-center rounded text-primary-800 hover:bg-primary-100">
                                          <Pencil size={12} />
                                        </button>
                                        <button type="button" aria-label="Eliminar bloque" onClick={() => handleDelete(block.id)}
                                          className="grid size-6 place-items-center rounded text-danger-700 hover:bg-danger-50">
                                          <Trash2 size={12} />
                                        </button><BotonRegistro entidad="HorarioEspecialista" id={block.id} titulo={`bloque de horario de las ${block.horaInicio}`} datos={block} />
                                      </div>
                                    </div>
                                    <div className="text-[11px] text-neutral-700">1 hora por cita · 1 turno</div>
                                    {block.observaciones && <div className="truncate text-neutral-700" title={block.observaciones}>{block.observaciones}</div>}
                                  </>
                                ) : (
                                  <><div className="font-medium text-primary-800">{hora} - {String(hHora + 1).padStart(2, '0')}:00</div><div className="text-neutral-500 mt-0.5">1 hora por cita · 1 turno</div></>
                                )}
                              </div>
                            </td>
                          );
                        }
                        const isSelected = selectedRange?.dia === dia && hHora >= selectedRange.horaInicio && hHora < selectedRange.horaFin;
                        return (
                          <td
                            key={dia}
                            className={cn(
                              'cursor-pointer select-none border-b border-l border-dashed p-0 transition-colors',
                              isSelected ? 'border-primary-300 bg-primary-100/70' : 'border-neutral-200 bg-neutral-50/50 hover:bg-primary-50'
                            )}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              isDraggingRef.current = true;
                              dragStartRef.current = { dia, hora: hHora };
                              dragEndRef.current = { dia, hora: hHora };
                              setSelectedRange({ dia, horaInicio: hHora, horaFin: hHora + 1 });
                            }}
                            onMouseEnter={() => {
                              if (!isDraggingRef.current || !dragStartRef.current) return;
                              if (dia !== dragStartRef.current.dia) return;
                              dragEndRef.current = { dia, hora: hHora };
                              const startHora = dragStartRef.current.hora;
                              const horaInicio = Math.min(startHora, hHora);
                              const horaFin = Math.max(startHora, hHora) + 1;
                              setSelectedRange({ dia, horaInicio, horaFin });
                            }}
                          >
                            <div className="flex min-h-7 items-center justify-center">
                              <Plus size={13} aria-hidden="true" className="text-neutral-400" />
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-xs text-neutral-700">
            <div className="w-3 h-3 rounded bg-primary-50 border border-primary-200" />
            <span>Bloque activo</span>
            <span className="ml-2 tabular-nums">{cantidadConUnidad(bloques.length, 'bloque', 'bloques')}</span>
            {selectedRange && (
              <span className="ml-auto text-primary-600 font-medium">
                {String(selectedRange.horaInicio).padStart(2, '0')}:00 - {String(selectedRange.horaFin).padStart(2, '0')}:00
              </span>
            )}
          </div>
        </section>
      )}

      {/* Bloque Form Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
          <div className="max-h-full w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-4 shadow-2xl sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">{editingBloqueId ? 'Editar Bloque' : 'Nuevo Bloque'}</h3>
              <button onClick={() => setShowForm(false)} className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className={cn('block text-sm font-medium mb-1', bloqueTouched.diaSemana && bloqueErrors.diaSemana ? 'text-danger-700' : 'text-neutral-700')}>
                  Día de la Semana <span className="text-danger-600">*</span>
                </label>
                <select name="diaSemana" value={form.diaSemana} onChange={handleChange} onBlur={() => handleBlur('diaSemana', form.diaSemana)}
                  className={cn('w-full border rounded-lg px-3 py-2', bloqueTouched.diaSemana && bloqueErrors.diaSemana ? 'border-danger-400 bg-danger-50' : '')}>
                  {DIAS_SEMANA.map((d, i) => <option key={i} value={i}>{d}</option>)}
                </select>
                {bloqueTouched.diaSemana && bloqueErrors.diaSemana && <p role="alert" className="text-xs text-danger-600 mt-1">{bloqueErrors.diaSemana}</p>}
              </div>
              <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
                <div>
                  <label className={cn('block text-sm font-medium mb-1', bloqueTouched.horaInicio && bloqueErrors.horaInicio ? 'text-danger-700' : 'text-neutral-700')}>
                     Hora de inicio <span className="text-danger-600">*</span>
                  </label>
                  <div className="relative">
                    <input type="time" name="horaInicio" value={form.horaInicio} onChange={handleChange} onBlur={() => handleBlur('horaInicio', form.horaInicio)}
                      className={cn('w-full border rounded-lg px-3 py-2', bloqueTouched.horaInicio && bloqueErrors.horaInicio ? 'border-danger-400 bg-danger-50 pr-10' : '')} />
                    {bloqueTouched.horaInicio && bloqueErrors.horaInicio && (
                      <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                         <CircleAlert aria-hidden="true" size={20} className="text-danger-600" />
                      </div>
                    )}
                  </div>
                  {bloqueTouched.horaInicio && bloqueErrors.horaInicio && <p role="alert" className="text-xs text-danger-600 mt-1">{bloqueErrors.horaInicio}</p>}
                </div>
                <div>
                  <label className={cn('block text-sm font-medium mb-1', bloqueTouched.horaFin && bloqueErrors.horaFin ? 'text-danger-700' : 'text-neutral-700')}>
                     Hora de fin <span className="text-danger-600">*</span>
                  </label>
                  <div className="relative">
                    <input type="time" name="horaFin" value={form.horaFin} onChange={handleChange} onBlur={() => handleBlur('horaFin', form.horaFin)}
                      className={cn('w-full border rounded-lg px-3 py-2', bloqueTouched.horaFin && bloqueErrors.horaFin ? 'border-danger-400 bg-danger-50 pr-10' : '')} />
                    {bloqueTouched.horaFin && bloqueErrors.horaFin && (
                      <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
                         <CircleAlert aria-hidden="true" size={20} className="text-danger-600" />
                      </div>
                    )}
                  </div>
                  {bloqueTouched.horaFin && bloqueErrors.horaFin && <p role="alert" className="text-xs text-danger-600 mt-1">{bloqueErrors.horaFin}</p>}
                </div>
              </div>
              <div>
                 <p className="text-sm font-medium text-neutral-800">Duración por cita: 1 hora</p>
                 <p className="mt-1 text-xs text-neutral-600">El bloque ofrece solo turnos completos de 60 minutos.</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Observaciones</label>
                <TextoArea name="observaciones" value={form.observaciones} onChange={handleChange} className="w-full border rounded-lg px-3 py-2" rows={2} />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setShowForm(false)} className="px-4 py-2 border rounded-lg hover:bg-neutral-50">Cancelar</button>
              <Button onClick={handleSave} disabled={saving}>{saving ? 'Guardando...' : editingBloqueId ? 'Actualizar' : 'Crear'}</Button>
            </div>
          </div>
        </div>
      )}

      <section aria-label="Feriados" className="rounded-xl border border-neutral-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-4">
          <h2 className="text-sm font-semibold text-neutral-900">
            <button type="button" aria-expanded={showFeriados} aria-controls={showFeriados ? 'listado-feriados' : undefined}
              onClick={() => setShowFeriados((actual) => !actual)} className={cn('flex min-h-8 items-center gap-1.5 rounded', focoFiltro)}>
              <ChevronDown size={15} aria-hidden="true" className={cn(!showFeriados && '-rotate-90')} />
              <CalendarX size={15} aria-hidden="true" className="text-primary-800" />
              Feriados
              <span className="text-xs font-normal text-neutral-700">{cantidadConUnidad(feriados.filter((f) => f.activo).length, 'activo', 'activos')}</span>
            </button>
          </h2>
          <Button type="button" variant="outline" size="sm" icon={<Plus size={14} aria-hidden="true" />}
            onClick={openCreateFeriado} className="min-h-8 border-neutral-500">Nuevo feriado</Button>
        </div>
        {showFeriados && (
          <div id="listado-feriados" className="border-t border-neutral-200">
            {feriados.length === 0 ? (
              <p className="p-4 text-center text-sm text-neutral-700">No hay feriados registrados.</p>
            ) : (
              <table className="responsive-list-table w-full text-sm" role="table" aria-label="Feriados">
                <thead role="rowgroup">
                  <tr role="row" className="border-b border-neutral-200 bg-neutral-50 text-left text-neutral-900">
                    {['Fecha', 'Nombre', 'Estado', 'Acciones'].map((columna) => (
                      <th key={columna} scope="col" className="px-3 py-2 text-xs font-semibold">{columna}</th>
                    ))}
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {feriados.map((f) => {
                    const fecha = new Date(f.fecha).toLocaleDateString('es-EC', { year: 'numeric', month: 'long', day: 'numeric' });
                    return (
                      <tr key={f.id} role="row" className="border-b border-neutral-100 last:border-b-0 hover:bg-neutral-50">
                        <td role="cell" data-label="Fecha" className="px-3 py-1.5 font-medium text-neutral-800">{fecha}</td>
                        <td role="cell" data-label="Nombre" className="px-3 py-1.5 text-neutral-700">{f.nombre}</td>
                        <td role="cell" data-label="Estado" className="px-3 py-1.5">
                          <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', f.activo ? 'bg-primary-50 text-primary-900' : 'bg-neutral-100 text-neutral-700')}>
                            {f.activo ? 'Activo' : 'Inactivo'}
                          </span>
                        </td>
                        <td role="cell" data-wide="" className="px-3 py-1.5">
                          <div className="flex gap-1">
                            <button type="button" onClick={() => toggleFeriado(f)} aria-label={f.activo ? 'Deshabilitar' : 'Habilitar'}
                              className="grid size-8 place-items-center rounded-lg text-neutral-700 hover:bg-neutral-100"><ToggleLeft size={14} /></button>
                            <button type="button" onClick={() => openEditFeriado(f)} aria-label="Editar feriado"
                              className="grid size-8 place-items-center rounded-lg text-primary-800 hover:bg-primary-50"><Pencil size={14} /></button>
                            <button type="button" onClick={() => handleDeleteFeriado(f.id)} aria-label="Eliminar feriado"
                              className="grid size-8 place-items-center rounded-lg text-danger-700 hover:bg-danger-50"><Trash2 size={14} /></button><BotonRegistro entidad="Feriado" id={f.id} titulo={`feriado ${f.nombre}`} datos={f} />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}
      </section>

      {/* Feriado Form Modal */}
      {showFeriadoForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-6">
          <div className="max-h-full w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-4 shadow-2xl sm:p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold">{editingFeriadoId ? 'Editar Feriado' : 'Nuevo Feriado'}</h3>
              <button onClick={() => setShowFeriadoForm(false)} className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Fecha <span className="text-danger-600">*</span></label>
                <input type="date" name="fecha" value={feriadoForm.fecha} onChange={handleFeriadoChange}
                  className={cn('w-full border rounded-lg px-3 py-2', !feriadoForm.fecha ? 'border-danger-300' : '')} />
                {!feriadoForm.fecha && <p className="text-xs text-danger-600 mt-1">La fecha es obligatoria</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Nombre del feriado <span className="text-danger-600">*</span></label>
                 <TextoInput type="text" name="nombre" value={feriadoForm.nombre} onChange={handleFeriadoChange} placeholder="Ej.: Año Nuevo"
                  className={cn('w-full border rounded-lg px-3 py-2', !feriadoForm.nombre ? 'border-danger-300' : '')} />
                {!feriadoForm.nombre && <p className="text-xs text-danger-600 mt-1">El nombre es obligatorio</p>}
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button onClick={() => setShowFeriadoForm(false)} className="px-4 py-2 border rounded-lg hover:bg-neutral-50">Cancelar</button>
              <button onClick={handleSaveFeriado} disabled={saving || !feriadoForm.fecha || !feriadoForm.nombre} className="px-4 py-2 bg-danger-600 text-white rounded-lg hover:bg-danger-700 disabled:opacity-50">
                {saving ? 'Guardando...' : editingFeriadoId ? 'Actualizar' : 'Crear'}
              </button>
            </div>
          </div>
        </div>
      )}
      {dialogoCitas}
    </PaginaAdminCompacta>
  );
}
