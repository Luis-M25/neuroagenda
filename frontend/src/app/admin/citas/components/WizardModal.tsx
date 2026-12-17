'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { cantidadConUnidad, cn, etiquetaDatoPaciente, etiquetaEstadoCita, toDateInputValue, fechaCivil } from '@/lib/utils';
import { permiteTurnoCompleto } from '@/lib/duracion-cita';
import { PROTOCOLOS, CONFIRMACION_SIN_CORREO, ajustarCitasAlTotal, type WizardState, type CitaFecha } from '../hooks/useAppointmentWizard';
import { nombreVisible } from '@/lib/nombres-persona';
import { contieneBusqueda } from '@/lib/busqueda-persona';
import { horariosApi, feriadosApi, especialistasApi, citasApi } from '@/lib/api-client';
import {
  X, Search, User, ChevronLeft, ChevronRight, Plus,
  CalendarDays, Clock, CircleCheck as CheckCircle,
} from 'lucide-react';
import { TextoArea, TextoInput } from '@/components/forms/CampoConContador';
import { DialogoModal } from '@/components/ui/dialogo-modal';
import { ConfirmacionCitaFields } from './ConfirmacionCitaFields';
import { SelectorPasanteCita } from './SelectorPasanteCita';
import { useCarga } from '@/hooks/useCarga';
interface WizardModalProps {
  wizard: WizardState;
  setWizard: (updater: WizardState | ((prev: WizardState) => WizardState)) => void;
  wizardErrors: Record<string, string>;
  setWizardErrors: (e: Record<string, string>) => void;
  saving: boolean;
  totalCitasAgendadas: number;
  validateStep2: () => boolean;
  handleSaveAll: (onSuccess: () => void) => Promise<void>;
  onClose: () => void;
  onSuccess: () => void;
  especialistas: any[];
  especialidades: string[];
  pacienteSearch: any;
  pacienteQuick: any;
  pacienteData: any;
}

export function WizardModal({
  wizard, setWizard, wizardErrors, setWizardErrors, saving, totalCitasAgendadas, validateStep2, handleSaveAll,
  onClose, onSuccess, especialistas, especialidades, pacienteSearch, pacienteQuick, pacienteData,
}: WizardModalProps) {
  const [step, setStep] = useState(1);
  // Un paciente recién registrado se elige solo, como al seleccionarlo de la búsqueda: se pasa al paso 2.
  const [pacienteVisto, setPacienteVisto] = useState(wizard.pacienteId);
  if (wizard.pacienteId !== pacienteVisto) { setPacienteVisto(wizard.pacienteId); if (wizard.pacienteId) setStep(2); }
  const [busquedaEspecialista, setBusquedaEspecialista] = useState('');
  const [showEspecialistaList, setShowEspecialistaList] = useState(false);
  const [globalCalMonth, setGlobalCalMonth] = useState(new Date().getMonth());
  const [globalCalYear, setGlobalCalYear] = useState(new Date().getFullYear());

  const disponibleSinCita = especialistas.filter((e) =>
    (!wizard.especialidad || e.especialista?.especialidad === wizard.especialidad)
    && !wizard.especialistas.some((es) => es.id === e.especialista?.id));

  const goToStep = (s: number) => {
    if (s === 3 && !validateStep2()) return;
    setWizardErrors({});
    setStep(s);
  };

  const selectPaciente = (p: any) => {
    setWizard((prev) => ({ ...prev, pacienteId: p.id, pacienteNombre: nombreVisible(p), pacienteIdentificacion: p.numeroIdentificacion, ...CONFIRMACION_SIN_CORREO }));
    setWizardErrors({});
    setStep(2);
  };

  const selectProtocolo = (value: string) => {
    const proto = PROTOCOLOS.find((pp) => pp.value === value);
    setWizard((prev) => ({
      ...prev,
      tipo: value,
      totalCitas: proto?.citas || 1,
      especialistas: ajustarCitasAlTotal(value === 'UNICA'
        ? prev.especialistas.slice(0, 1).map(e => ({ ...e, citasCount: 1 }))
        : prev.especialistas, proto?.citas || 1),
    }));
  };

  const addEspecialista = (esp: any) => {
    const e = esp.especialista || esp;
    setWizard((prev) => ({
      ...prev,
      especialidad: prev.especialidad || e.especialidad,
      especialistas: [...prev.especialistas, {
        id: e.id,
        nombre: nombreVisible(e),
        especialidad: e.especialidad,
        tienePasantes: e.tienePasantes || false,
        sede: e.sede || '',
        consultorio: e.consultorioPredeterminado || '',
        citasCount: prev.tipo === 'UNICA' ? 1 : 0,
        fechas: [],
      }],
    }));
    setBusquedaEspecialista('');
    setShowEspecialistaList(false);
  };

  const removeEspecialista = (id: string) => setWizard((prev) => ({ ...prev, especialistas: prev.especialistas.filter((e) => e.id !== id) }));

  const updateEspCitasCount = (id: string, count: number) => {
    setWizard((prev) => {
      const otras = prev.especialistas.reduce((s, e) => s + (e.id === id ? 0 : e.citasCount), 0);
      const citasCount = Math.min(Math.max(0, count), Math.max(0, prev.totalCitas - otras));
      return { ...prev, especialistas: prev.especialistas.map((e) => e.id === id ? { ...e, citasCount,
        fechas: citasCount < e.fechas.length ? e.fechas.slice(0, citasCount) : e.fechas } : e) };
    });
  };

  const addFechaToEspecialista = (espId: string, fecha: CitaFecha) => {
    setWizard((prev) => ({
      ...prev,
      especialistas: prev.especialistas.map((e) => {
        if (e.id !== espId) return e;
        if (e.fechas.length >= e.citasCount) return e;
        return { ...e, fechas: [...e.fechas, fecha] };
      }),
    }));
  };

  const removeFechaFromEspecialista = (espId: string, idx: number) => {
    setWizard((prev) => ({
      ...prev,
      especialistas: prev.especialistas.map((e) => {
        if (e.id !== espId) return e;
        return { ...e, fechas: e.fechas.filter((_, i) => i !== idx) };
      }),
    }));
  };

  const totalAsignadas = wizard.especialistas.reduce((s, e) => s + e.citasCount, 0);

  return (
    <DialogoModal tituloId="nueva-cita-titulo" onClose={onClose} className="h-dvh max-h-dvh w-full max-w-full overflow-hidden rounded-none open:flex sm:h-[calc(100dvh-2rem)] sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)] sm:max-w-(--breakpoint-2xl) sm:rounded-xl lg:h-[calc(100dvh-3rem)] lg:max-h-[calc(100dvh-3rem)]">
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex items-center justify-between p-4 border-b shrink-0">
            <div><h2 id="nueva-cita-titulo" className="text-lg font-bold">Nueva cita</h2>
              <p role="status" className="text-xs text-neutral-600 mt-0.5">
                {step === 1 && 'Buscar paciente'}{step === 2 && 'Protocolo y especialistas'}{step === 3 && `Agendar ${cantidadConUnidad(wizard.totalCitas, 'cita', 'citas')}`}
              </p>
            </div>
            <button type="button" aria-label="Cerrar nueva cita" onClick={onClose} className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
          </div>

          <div className="flex px-4 pt-3 gap-1.5 shrink-0">
            {[1, 2, 3].map((s) => (
              <div key={s} className="flex items-center gap-1.5">
                <div aria-current={step === s ? 'step' : undefined} className={cn('w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold', step >= s ? 'bg-primary-800 text-white' : 'bg-neutral-200 text-neutral-700')}>{s}</div>
                {s < 3 && <div className={cn('w-10 h-0.5', step > s ? 'bg-primary-400' : 'bg-neutral-200')} />}
              </div>
            ))}
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
            {step === 1 && (
              <div className="space-y-3">
                <div className="relative">
                  <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
                  <TextoInput type="text" aria-label="Buscar paciente" placeholder="Nombre, cédula o pasaporte..." value={pacienteSearch.busquedaPaciente} onChange={(e) => pacienteSearch.setBusquedaPaciente(e.target.value)} autoFocus className="w-full pl-10 pr-4 border rounded-lg px-3 py-2 text-sm outline-hidden focus:ring-2 focus:ring-primary-500" />
                  {pacienteSearch.searchingPaciente && <div className="absolute right-3 top-1/2 -translate-y-1/2"><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-600" /></div>}
                </div>
                {pacienteSearch.pacientesResult.length > 0 && (
                  <div className="border rounded-lg divide-y max-h-64 overflow-y-auto">
                    {pacienteSearch.pacientesResult.map((p: any) => (
                      <button key={p.id} onClick={() => selectPaciente(p)} className="w-full text-left px-3 py-2.5 hover:bg-neutral-50 flex items-center gap-3 text-sm">
                        <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center shrink-0"><User size={14} className="text-primary-600" /></div>
                        <div className="min-w-0"><p className="font-medium truncate">{nombreVisible(p)}</p><p className="text-xs text-neutral-500">{p.numeroIdentificacion}</p></div>
                      </button>
                    ))}
                  </div>
                )}
                {wizard.pacienteId && (
                  <div className="aviso aviso-exito p-3 flex items-center gap-2 text-sm">
                    <CheckCircle size={16} className="text-success-600 shrink-0" /><span className="font-medium text-success-800">{wizard.pacienteNombre}</span><span className="text-success-600">({wizard.pacienteIdentificacion})</span>
                  </div>
                )}
                <button onClick={() => pacienteQuick.openQuickPaciente()} className="min-h-6 text-sm text-primary-800 hover:underline flex items-center gap-1"><Plus size={14} /> Registro rápido de pacientes</button>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-neutral-800 mb-2">Protocolo de atención</label>
                  <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2">
                    {PROTOCOLOS.map((p) => (
                       <button key={p.value} onClick={() => selectProtocolo(p.value)} aria-pressed={wizard.tipo === p.value}
                        className={cn('text-left p-3 rounded-lg border-2 transition-all', wizard.tipo === p.value ? 'border-primary-500 bg-primary-50 shadow-sm' : 'border-neutral-200 bg-white hover:border-primary-200')}>
                         <div className="font-semibold text-sm">{p.label}</div><div className="text-xs text-neutral-600 mt-0.5">{p.desc}</div><div className="text-xs font-bold text-primary-800 mt-1">{p.citas} cita{p.citas !== 1 ? 's' : ''}</div>
                      </button>
                    ))}
                  </div>
                  {wizard.tipo && wizard.tipo !== 'UNICA' && (
                    <div className="mt-2 bg-neutral-50 rounded-lg p-2 flex items-center gap-2 text-sm">
                       <label htmlFor="total-citas-protocolo" className="text-neutral-600">Total citas:</label>
                       <input id="total-citas-protocolo" type="number" min={1} max={20} value={wizard.totalCitas} onChange={(e) => setWizard((prev) => { const totalCitas = Math.max(1, parseInt(e.target.value) || 1); return { ...prev, totalCitas, especialistas: ajustarCitasAlTotal(prev.especialistas, totalCitas) }; })} className="w-16 border rounded px-2 py-1 font-bold text-center text-sm" />
                    </div>
                  )}
                  {wizardErrors.tipo && <p className="text-xs text-danger-600 mt-1">{wizardErrors.tipo}</p>}
                </div>

                <div>
                   <label htmlFor="especialidad-nueva-cita" className="block text-sm font-semibold text-neutral-800 mb-2">Especialidad <span aria-hidden="true" className="text-danger-700">*</span></label>
                   <select id="especialidad-nueva-cita" required value={wizard.especialidad} onChange={(e) => setWizard((prev) => ({ ...prev, especialidad: e.target.value }))}
                    className={cn('w-full border rounded-lg px-3 py-2 text-sm outline-hidden focus:ring-2 focus:ring-primary-500', wizardErrors.especialidad && 'border-danger-400')}>
                    <option value="">Seleccione una especialidad</option>{especialidades.map((e) => <option key={e} value={e}>{e}</option>)}
                  </select>
                  {wizardErrors.especialidad && <p className="text-xs text-danger-600 mt-1">{wizardErrors.especialidad}</p>}
                </div>

                {wizard.especialidad && (
                  <div>
                     <label htmlFor="buscar-especialista-cita" className="block text-sm font-semibold text-neutral-800 mb-2">Agregar especialistas</label>
                    {wizard.tipo === 'UNICA' && wizard.especialistas.length >= 1 ? (
                       <p className="aviso aviso-advertencia text-xs px-3 py-2">Cita única: solo se permite 1 especialista</p>
                    ) : (
                       <div className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setShowEspecialistaList(false); }}>
                         <TextoInput id="buscar-especialista-cita" type="text" value={busquedaEspecialista} onChange={(e) => { setBusquedaEspecialista(e.target.value); setShowEspecialistaList(true); }} onFocus={() => setShowEspecialistaList(true)}
                          placeholder="Escriba para buscar especialista..." className="w-full border rounded-lg px-3 py-2 text-sm outline-hidden focus:ring-2 focus:ring-primary-500" />
                        {showEspecialistaList && (
                          <div className="absolute z-10 top-full mt-1 w-full border rounded-lg bg-white shadow-lg max-h-40 overflow-y-auto">
                            {(() => {
                              const filtered = disponibleSinCita.filter((e: any) => contieneBusqueda(nombreVisible(e.especialista ?? {}), busquedaEspecialista));
                               if (filtered.length === 0) return <div className="px-3 py-2 text-xs text-neutral-600">Sin resultados</div>;
                               return filtered.map((e: any) => (<button key={e.especialista?.id} type="button" onClick={() => addEspecialista(e)} className="w-full text-left px-3 py-2 text-sm hover:bg-neutral-50">{nombreVisible(e.especialista ?? {})}</button>));
                            })()}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {wizard.especialistas.length > 0 && (
                  <div className="space-y-1.5"><label className="block text-xs font-medium text-neutral-500">Seleccionados ({wizard.especialistas.length})</label>
                    {wizard.especialistas.map((esp) => (
                      <div key={esp.id} className="flex items-center gap-2 border rounded-lg px-3 py-2 bg-neutral-50 text-sm">
                         <div className="flex-1 min-w-0"><span className="font-medium truncate block">{esp.nombre}</span><span className="text-xs text-neutral-600">{esp.especialidad}</span></div>
                         <button aria-label={`Quitar a ${esp.nombre}`} onClick={() => removeEspecialista(esp.id)} className="p-1 text-danger-700 hover:text-danger-800"><X size={16} /></button>
                      </div>
                    ))}
                  </div>
                )}
                {wizardErrors.especialistas && <p className="text-xs text-danger-600">{wizardErrors.especialistas}</p>}
              </div>
            )}

            {step === 3 && (
              <div className="space-y-4">
                {wizard.especialistas.map((esp) => (
                  <div key={esp.id} className="border rounded-xl p-3 space-y-3">
                    <div className="flex items-center gap-3">
                       <div className="flex-1 min-w-0"><p className="text-sm font-semibold text-neutral-800 truncate">{esp.nombre}</p><p className="text-xs text-neutral-600">{esp.especialidad}</p></div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-xs text-neutral-500">Citas:</span>
                        <button onClick={() => updateEspCitasCount(esp.id, esp.citasCount - 1)} disabled={esp.citasCount <= 0 || wizard.tipo === 'UNICA'} className="w-6 h-6 rounded border bg-white text-xs hover:bg-neutral-100 disabled:opacity-30">-</button>
                        <span className="text-sm font-bold w-5 text-center">{esp.citasCount}</span>
                        <button onClick={() => updateEspCitasCount(esp.id, esp.citasCount + 1)} disabled={wizard.tipo === 'UNICA' || totalAsignadas >= wizard.totalCitas} title={totalAsignadas >= wizard.totalCitas ? 'Ya asignó todas las citas del protocolo' : undefined} className="w-6 h-6 rounded border bg-white text-xs hover:bg-neutral-100 disabled:opacity-30">+</button>
                      </div>
                    </div>
                    {esp.citasCount > 0 && esp.tienePasantes && <SelectorPasanteCita
                      especialistaId={esp.id} pasanteId={esp.pasanteId} ocupado={saving}
                      onSeleccionar={(id) => setWizard((prev) => ({ ...prev, especialistas: prev.especialistas.map(
                        (actual) => actual.id === esp.id ? { ...actual, pasanteId: id || undefined, fechas: [] } : actual,
                      ) }))} />}
                    {esp.citasCount > 0 && (
                      <CalendarMini
                        key={esp.pasanteId ?? esp.id}
                        esp={esp}
                        wizardId={wizard.pacienteId}
                        globalCalMonth={globalCalMonth} globalCalYear={globalCalYear}
                        setGlobalCalMonth={setGlobalCalMonth} setGlobalCalYear={setGlobalCalYear}
                        addFecha={addFechaToEspecialista} removeFecha={removeFechaFromEspecialista}
                      />
                    )}
                  </div>
                ))}

                <div className="flex items-center gap-2 text-sm">
                   <span className={cn('font-bold', totalAsignadas === wizard.totalCitas && totalCitasAgendadas === wizard.totalCitas ? 'text-success-800' : 'text-warning-800')}>
                    Progreso: {totalCitasAgendadas} / {wizard.totalCitas} agendadas
                  </span>
                   {totalAsignadas !== wizard.totalCitas && <span className="text-xs text-neutral-600">({totalAsignadas} asignadas)</span>}
                </div>
                {wizardErrors.citasCount && <p className="text-xs text-danger-600">{wizardErrors.citasCount}</p>}
                {wizardErrors.fechas && <p role="alert" className="text-xs text-danger-700">{wizardErrors.fechas}</p>}

                <div>
                   <label htmlFor="motivo-nueva-cita" className="block text-sm font-medium text-neutral-700 mb-1">Motivo de la consulta (opcional)</label>
                   <TextoArea id="motivo-nueva-cita" value={wizard.motivo} onChange={(e) => setWizard((prev) => ({ ...prev, motivo: e.target.value }))} rows={2} className="w-full border rounded-lg px-3 py-2 text-sm outline-hidden focus:ring-2 focus:ring-primary-500" placeholder="Describa el motivo de la consulta..." />
                </div>

                <ConfirmacionCitaFields wizard={wizard} disabled={saving} error={wizardErrors.correoConfirmacion}
                  correoPaciente={pacienteData?.id === wizard.pacienteId ? pacienteData?.email : undefined}
                  onCambiar={(cambio) => setWizard((prev) => ({ ...prev, ...cambio }))} />

                <button onClick={() => handleSaveAll(onSuccess)} disabled={saving}
                   className="w-full py-2.5 text-sm font-medium text-white bg-success-700 rounded-lg hover:bg-success-800 disabled:opacity-50 flex items-center justify-center gap-2">
                  {saving ? <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> Guardando…</> : `Guardar ${cantidadConUnidad(totalCitasAgendadas, 'cita', 'citas')}`}
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between p-4 border-t shrink-0">
            <button onClick={() => setStep(Math.max(1, step - 1))} disabled={step === 1} className="px-4 py-2 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50 disabled:opacity-50">Anterior</button>
            {step < 3 ? (
               <button onClick={() => goToStep(step + 1)} disabled={step === 1 && !wizard.pacienteId} className="px-4 py-2 text-sm font-medium text-white bg-primary-800 rounded-lg hover:bg-primary-900 disabled:opacity-50">Siguiente</button>
            ) : null}
          </div>
        </div>

        {/* Right Panel */}
        <SidePanel pacienteData={pacienteData} pacienteId={wizard.pacienteId} />
    </DialogoModal>
  );
}

function SidePanel({ pacienteData, pacienteId }: { pacienteData: any; pacienteId: string }) {
  // Sin detalle (o si falla la consulta) se muestran los datos que ya trae el asistente.
  const { datos: detail, cargando: loading } = useCarga<any>(pacienteId ? `paciente:${pacienteId}` : null,
    () => import('@/lib/api-client').then(({ pacientesApi }) => pacientesApi.getById(pacienteId)));
  const data = detail || pacienteData;

  const formatFecha = (f?: string) => {
    const valor = toDateInputValue(f); if (!valor) return '-';
    const [y, m, d] = valor.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('es-EC', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };

  const calcEdad = (f?: string) => {
    if (!f) return null;
    const nac = fechaCivil(f);
    const hoy = new Date();
    let edad = hoy.getFullYear() - nac.getFullYear();
    const m = hoy.getMonth() - nac.getMonth();
    if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--;
    return edad;
  };

  return (
    <div className="w-72 border-l bg-neutral-50 shrink-0 hidden lg:flex flex-col">
      <div className="p-4 border-b bg-white"><h3 className="text-sm font-bold text-neutral-800 flex items-center gap-1.5"><User size={14} /> Paciente</h3></div>
      {loading ? (
        <div className="flex-1 flex items-center justify-center"><div className="animate-spin h-4 w-4 border-b-2 border-primary-600 rounded-full" /></div>
      ) : data ? (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-neutral-800">{nombreVisible(data)}</p>
            <p className="text-neutral-500">{data.numeroIdentificacion}</p>
            {data.telefono && <p className="text-neutral-500">Teléfono: {data.telefono}</p>}
            {data.fechaNacimiento && (
              <p className="text-neutral-500">
                Nacimiento: {formatFecha(data.fechaNacimiento)}
                {calcEdad(data.fechaNacimiento) != null && <span className="ml-1">({calcEdad(data.fechaNacimiento)} años)</span>}
              </p>
            )}
            {data.grupoSanguineo && <p className="text-neutral-500">Grupo sanguíneo: {etiquetaDatoPaciente(data.grupoSanguineo)}</p>}
            {data.tipoSeguro && <p className="text-neutral-500">Seguro: {etiquetaDatoPaciente(data.tipoSeguro)}</p>}
          </div>
          {data.alergias && (
            <div><p className="text-xs font-semibold text-neutral-600 mb-1">Alergias</p><p className="text-xs text-orange-700 bg-orange-50 rounded px-2 py-1">{typeof data.alergias === 'string' ? data.alergias : data.alergias.join(', ')}</p></div>
          )}
          {data.citas && data.citas.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-neutral-600 mb-1">Historial ({data.citas.length} citas)</p>
              <div className="space-y-1">
                {data.citas.slice(0, 20).map((c: any, i: number) => (
                  <div key={i} className="text-[10px] bg-white rounded p-1.5 border space-y-0.5">
                    <div className="flex items-center gap-1 flex-wrap">
                      <CalendarDays size={10} className="text-neutral-400 shrink-0" />
                      <span className="text-neutral-600">{formatFecha(c.fecha)}</span>
                       {c.horaInicio && <span className="text-neutral-600">{c.horaInicio.slice(0, 5)}</span>}
                      <span className="text-neutral-300">·</span>
                      <span className="font-medium text-neutral-700 truncate">{c.especialidad || '-'}</span>
                    </div>
                     <div className="flex items-center gap-1 text-neutral-600">
                      {c.especialista && <span className="truncate">{nombreVisible(c.especialista)}</span>}
                      {c.estado && (
                        <>
                          <span className="text-neutral-300">·</span>
                          <span className={cn(
                             c.estado === 'ATENDIDA' && 'text-success-800',
                             c.estado === 'PENDIENTE' && 'text-info-800',
                             c.estado === 'CANCELADA' && 'text-danger-700',
                             c.estado === 'NO_ASISTIO' && 'text-orange-800',
                          )}>{etiquetaEstadoCita(c.estado)}</span>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center text-xs text-neutral-600 p-4 text-center">
          {pacienteId ? 'Cargando…' : 'Seleccione un paciente'}
        </div>
      )}
    </div>
  );
}

function CalendarMini({ esp, wizardId, globalCalMonth, globalCalYear, setGlobalCalMonth, setGlobalCalYear, addFecha, removeFecha }: any) {
  const [fechaSel, setFechaSel] = useState('');
  const [horaInicio, setHoraInicio] = useState('');
  const { datos: turnos, cargando: loadingSlots, error: errorTurnos } = useCarga(fechaSel ? `${esp.id}|${fechaSel}|${wizardId}|${esp.pasanteId ?? ''}` : null,
    (signal) => horariosApi.getDisponibles(esp.id, fechaSel, wizardId, esp.pasanteId, signal));
  const slots = turnos ?? [];
  const [horarioLocal, setHorarioLocal] = useState<any[]>([]);
  const [feriados, setFeriados] = useState<any[]>([]);
  const [bloqueos, setBloqueos] = useState<any[]>([]);
  const [citasMes, setCitasMes] = useState<any[]>([]);

  useEffect(() => {
    horariosApi.getByEspecialista(esp.id, true).then(setHorarioLocal).catch(() => setHorarioLocal([]));
    feriadosApi.getAll().then(setFeriados).catch(() => setFeriados([]));
    especialistasApi.getAllBloqueos().then(setBloqueos).catch(() => setBloqueos([]));
  }, [esp.id]);

  useEffect(() => {
    const inicio = `${globalCalYear}-${String(globalCalMonth + 1).padStart(2, '0')}-01`;
    const lastDay = new Date(globalCalYear, globalCalMonth + 1, 0).getDate();
    const fin = `${globalCalYear}-${String(globalCalMonth + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    citasApi.getAll({ fechaInicio: inicio, fechaFin: fin, especialistaId: esp.id })
      .then(setCitasMes).catch(() => setCitasMes([]));
  }, [esp.id, globalCalMonth, globalCalYear]);

  const getDayStatus = useCallback((day: number) => {
    const dateStr = `${globalCalYear}-${String(globalCalMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const dateObj = new Date(globalCalYear, globalCalMonth, day);
    const today = new Date(); today.setHours(0, 0, 0, 0);

    if (dateObj < today) return { label: 'Pasado', color: 'bg-neutral-100 text-neutral-300 cursor-not-allowed', clickable: false, title: 'Fecha pasada' };

    const diaSemana = dateObj.getDay();
    const trabaja = horarioLocal.some((horario) => permiteTurnoCompleto(horario, diaSemana));
    if (!trabaja) return { label: 'No laboral', color: 'bg-neutral-50 text-neutral-300 cursor-not-allowed', clickable: false, title: 'No laboral' };

    const esFeriado = feriados.find((f: any) => {
      const fd = new Date(f.fecha);
      return fd.getFullYear() === globalCalYear && fd.getMonth() === globalCalMonth && fd.getDate() === day && f.activo;
    });
    if (esFeriado) return { label: esFeriado.nombre || 'Feriado', color: 'bg-purple-200 text-purple-700 border border-purple-400 cursor-not-allowed', clickable: false, title: `Feriado: ${esFeriado.nombre}` };

    const diaBloqueado = bloqueos.filter((b: any) => {
      const inicio = new Date(b.fechaInicio);
      const fin = b.fechaFin ? new Date(b.fechaFin) : new Date(8640000000000000);
      return dateObj >= inicio && dateObj <= fin && (b.especialistaId === esp.id || b.especialistas?.some((e: any) => e.especialistaId === esp.id || e.id === esp.id));
    });
    if (diaBloqueado.length > 0) return { label: 'Bloqueado', color: 'bg-danger-100 text-danger-600 border border-danger-300 cursor-not-allowed', clickable: false, title: `Bloqueado: ${diaBloqueado[0].motivo || diaBloqueado[0].nombre || '—'}` };

    const citasDia = citasMes.filter((c: any) => {
      return toDateInputValue(c.fecha) === dateStr && !['CANCELADA', 'REAGENDADA'].includes(c.estado);
    });
    const tieneCitaPaciente = citasDia.some((c: any) => c.pacienteId === wizardId);

    const numCitas = citasDia.length;

    if (numCitas > 0) {
      const label = tieneCitaPaciente ? 'Paciente' : `${numCitas} cita${numCitas > 1 ? 's' : ''}`;
      const color = tieneCitaPaciente
        ? 'bg-orange-100 text-orange-700 border border-orange-400 hover:bg-orange-200 cursor-pointer'
        : 'bg-warning-100 text-warning-700 border border-warning-300 hover:bg-warning-200 cursor-pointer';
      return { label, color, clickable: true, title: tieneCitaPaciente ? 'El paciente ya tiene una cita ese día. Seleccione la fecha para ver los horarios.' : `${cantidadConUnidad(numCitas, 'cita agendada', 'citas agendadas')}. Seleccione el día para consultar la disponibilidad.` };
    }

    return { label: 'Libre', color: 'bg-success-100 text-success-700 border border-success-300 hover:bg-success-200 cursor-pointer', clickable: true, title: 'Seleccione el día para ver los horarios disponibles.' };
  }, [globalCalYear, globalCalMonth, horarioLocal, feriados, bloqueos, citasMes, wizardId, esp.id]);

  const handleDayClick = (day: number) => {
    const fechaStr = `${globalCalYear}-${String(globalCalMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (fechaSel === fechaStr) return;
    setFechaSel(fechaStr);
    setHoraInicio('');
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
         <button aria-label="Mes anterior" onClick={() => { if (globalCalMonth === 0) { setGlobalCalMonth(11); setGlobalCalYear(globalCalYear - 1); } else { setGlobalCalMonth(globalCalMonth - 1); } }} className="p-1.5 hover:bg-neutral-100 rounded"><ChevronLeft size={14} /></button>
        <span className="text-xs font-semibold">{new Date(globalCalYear, globalCalMonth).toLocaleString('es-EC', { month: 'short', year: 'numeric' })}</span>
         <button aria-label="Mes siguiente" onClick={() => { if (globalCalMonth === 11) { setGlobalCalMonth(0); setGlobalCalYear(globalCalYear + 1); } else { setGlobalCalMonth(globalCalMonth + 1); } }} className="p-1.5 hover:bg-neutral-100 rounded"><ChevronRight size={14} /></button>
      </div>
      <div className="grid grid-cols-7 gap-0.5">
         {['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa'].map((d) => <div key={d} className="text-center text-[10px] font-semibold text-neutral-600 py-0.5">{d}</div>)}
        {(() => {
          const firstDay = new Date(globalCalYear, globalCalMonth, 1).getDay();
          const daysInMonth = new Date(globalCalYear, globalCalMonth + 1, 0).getDate();
          const cells: React.ReactNode[] = [];
          for (let i = 0; i < firstDay; i++) cells.push(<div key={`e-${i}`} />);
          for (let d = 1; d <= daysInMonth; d++) {
            const fechaStr = `${globalCalYear}-${String(globalCalMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const status = getDayStatus(d);
            const isSel = fechaSel === fechaStr;
            cells.push(
               <button key={d} disabled={!status.clickable} onClick={() => handleDayClick(d)} aria-pressed={isSel}
                className={cn('text-[10px] p-0.5 rounded text-center relative', status.color, isSel && 'ring-2 ring-primary-500 ring-offset-1')}
                title={status.title}>
                <div className="font-semibold">{d}</div>
                <div className="text-[8px] leading-none truncate">{status.label}</div>
              </button>
            );
          }
          return cells;
        })()}
      </div>

      <div className="flex flex-wrap gap-1 text-[9px] text-neutral-400">
        <span className="bg-success-100 text-success-700 border border-success-300 rounded px-1">Libre/Disp.</span>
        <span className="bg-orange-100 text-orange-700 border border-orange-400 rounded px-1">Cita paciente</span>
        <span className="bg-purple-200 text-purple-700 border border-purple-400 rounded px-1">Feriado</span>
         <span className="bg-danger-100 text-danger-800 border border-danger-300 rounded px-1">Bloqueo</span>
      </div>

      {fechaSel && (
        <div>
          <p className="mb-1 text-xs font-medium text-neutral-700">Turnos de 1 hora</p>
          {loadingSlots ? (
             <div role="status" className="text-[10px] text-neutral-600 flex items-center gap-1"><div className="animate-spin rounded-full h-3 w-3 border-b-2 border-primary-600" /> Cargando horarios...</div>
           ) : errorTurnos ? <p role="alert" className="text-sm text-danger-700">{errorTurnos.message}</p> : slots.length > 0 ? (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(4.5rem,1fr))] gap-1">
              {slots.filter((s) => s.estado === 'DISPONIBLE').map((s, i) => (
                 <button key={i} onClick={() => setHoraInicio(s.horaInicio)}
                   aria-label={`Disponible de ${s.horaInicio} a ${s.horaFin}`} aria-pressed={horaInicio === s.horaInicio}
                   className={cn('min-h-6 px-0.5 rounded text-[10px] font-semibold border text-center', horaInicio === s.horaInicio ? 'bg-primary-800 text-white' : 'bg-white text-neutral-700 border-neutral-300 hover:border-primary-400')}>
                  {s.horaInicio.slice(0, 5)}
                </button>
              ))}
              {slots.filter((s) => s.estado !== 'DISPONIBLE').map((s, i) => {
                const isPaciente = s.estado === 'OCUPADO_PACIENTE';
                const color = isPaciente
                  ? 'bg-orange-50 border-orange-300 text-orange-600'
                  : 'bg-danger-50 border-danger-200 text-danger-600';
                const title = s.estado === 'OCUPADO_PACIENTE' ? 'El paciente ya tiene cita' : s.estado === 'OCUPADO_ESPECIALISTA' ? 'Ocupado — especialista' : 'Ocupado — pasante';
                return (
                  <div key={`oc-${i}`} className={cn('py-0.5 px-0.5 rounded text-center border cursor-not-allowed', color)} title={title}>
                     <div className="text-[10px] font-bold line-through">{s.horaInicio.slice(0, 5)} <span className="sr-only">{title}</span></div>
                  </div>
                );
              })}
            </div>
           ) : <p className="text-[10px] text-neutral-600">Sin horarios para esta fecha</p>}
        </div>
      )}

      {fechaSel && horaInicio && esp.fechas.length < esp.citasCount && (
        <button onClick={() => {
          const slot = slots.find((s) => s.horaInicio === horaInicio && s.estado === 'DISPONIBLE');
          if (!slot) return;
          addFecha(esp.id, { fecha: fechaSel, horaInicio, horaFin: slot.horaFin, duracionMinutos: slot.duracionMinutos, consultorio: esp.consultorio });
          setFechaSel(''); setHoraInicio('');
        }}
           className="min-h-6 px-2.5 py-1 bg-primary-800 text-white rounded text-xs hover:bg-primary-900">Agendar {new Date(fechaSel + 'T00:00:00').toLocaleDateString('es-EC', { day: 'numeric', month: 'short' })} {horaInicio.slice(0, 5)}</button>
      )}
      {fechaSel && horaInicio && esp.fechas.length >= esp.citasCount && (
         <p className="text-[10px] text-warning-800">Ya agendaste todas las citas para este especialista</p>
      )}

      {esp.fechas.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {esp.fechas.map((f: CitaFecha, i: number) => (
            <div key={i} className="flex items-center gap-1 text-[10px] bg-success-50 border border-success-200 rounded px-1.5 py-0.5">
              <CalendarDays size={10} className="text-success-600 shrink-0" />
              <span className="font-medium">{new Date(f.fecha + 'T00:00:00').toLocaleDateString('es-EC', { day: '2-digit', month: '2-digit' })}</span>
              <Clock size={10} className="text-success-600 shrink-0" />
              <span>{f.horaInicio.slice(0, 5)}</span>
               <button aria-label={`Quitar cita del ${f.fecha} a las ${f.horaInicio}`} onClick={() => removeFecha(esp.id, i)} className="grid min-h-6 min-w-6 place-items-center text-danger-700 hover:text-danger-800"><X size={12} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
