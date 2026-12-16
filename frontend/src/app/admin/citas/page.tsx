'use client';

import { EstadoConfirmacionesCita } from '@/components/calendario/EstadoConfirmacionesCita';
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { citasApi, especialistasApi, pacientesApi } from '@/lib/api-client';
import { cantidadConUnidad, cn, etiquetaEstadoCita, getEstadoCitaColor, formatDate } from '@/lib/utils';
import { requirePermission } from '@/lib/use-permission';
import { ROUTES } from '@/lib/routes';
import { toast } from 'sonner';
import Link from 'next/link';
import { UbicacionSelector } from '@/components/shared/UbicacionSelector';
import { DialogoModal } from '@/components/ui/dialogo-modal';
import { X, ArrowRight } from 'lucide-react';
import { usePacienteSearch } from '../hooks/usePacienteSearch';
import { usePacienteQuick } from '../hooks/usePacienteQuick';
import { useCitaDetail } from '../hooks/useCitaDetail';
import { useCitaCancel } from '../hooks/useCitaCancel';
import { useCitasPaginadas } from './hooks/useCitasPaginadas';

import AppointmentFilters from './components/AppointmentFilters';
import AppointmentTable from './components/AppointmentTable/AppointmentTable';
import { PaginaAdminCompacta } from '../components/PaginaAdminCompacta';
import { CitasPagination } from './components/CitasPagination';
import { WizardModal } from './components/WizardModal';
import { ModificarCitaModal } from './components/ModificarCitaModal';
import { PageSkeleton } from '@/components/ui/skeleton';
import { useAppointmentHce } from './hooks/useAppointmentHce';
import { useAppointmentWizard } from './hooks/useAppointmentWizard';
import { TextoArea, TextoInput } from '@/components/forms/CampoConContador';
import { limiteIdentificacion } from '@/components/forms/limites-texto';
import type { UsuarioConEspecialista } from '@/types/especialista';

export default function CitasPage() {
  const searchParams = useSearchParams();
  const [especialistas, setEspecialistas] = useState<UsuarioConEspecialista[]>([]);
  const [especialidades, setEspecialidades] = useState<string[]>([]);

  const calcEdadCita = (fechaNac?: string) => {
    if (!fechaNac) return '-';
    const nac = new Date(fechaNac);
    const hoy = new Date();
    let edad = hoy.getFullYear() - nac.getFullYear();
    const m = hoy.getMonth() - nac.getMonth();
    if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--;
    return cantidadConUnidad(edad, 'año', 'años');
  };

  const [filtroFechaInicio, setFiltroFechaInicio] = useState(searchParams.get('fechaInicio') || '');
  const [filtroFechaFin, setFiltroFechaFin] = useState(searchParams.get('fechaFin') || '');
  const [filtroEspecialidad, setFiltroEspecialidad] = useState(searchParams.get('especialidad') || '');
  const [filtroEspecialista, setFiltroEspecialista] = useState(searchParams.get('especialistaId') || '');
  const [filtroEstado, setFiltroEstado] = useState(searchParams.get('estado') || '');
  const [filtroPaciente, setFiltroPaciente] = useState(searchParams.get('searchPaciente') || '');
  const [expandedRecurrente, setExpandedRecurrente] = useState<Set<string>>(new Set());

  const [showWizard, setShowWizard] = useState(false);
  const wizardCtl = useAppointmentWizard();
  const { wizard, setWizard, wizardErrors, setWizardErrors, saving, totalCitasAgendadas, validateStep2, handleSaveAll, INITIAL_WIZARD } = wizardCtl;
  const [pacienteData, setPacienteData] = useState<any>(null);

  const pacienteSearch = usePacienteSearch();
  const pacienteQuick = usePacienteQuick((p: any) => {
    setWizard((prev) => ({
      ...prev, pacienteId: p.id, pacienteNombre: `${p.nombres} ${p.apellidos}`, pacienteIdentificacion: p.numeroIdentificacion,
    }));
    setPacienteData(p);
    setWizardErrors({});
  });
  const [citaModify, setCitaModify] = useState<any>(null);
  const citaDetail = useCitaDetail();
  const citaCancel = useCitaCancel();
  const hce = useAppointmentHce();

  useEffect(() => {
    if (citaDetail.showDetail) {
      hce.loadHceData(citaDetail.showDetail);
      hce.setDetailTab('cita');
      hce.setExpandedHce(new Set());
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- callbacks estables via useCallback en useAppointmentHce
  }, [citaDetail.showDetail, hce.loadHceData, hce.setDetailTab, hce.setExpandedHce]);

  useEffect(() => {
    if (wizard.pacienteId) {
      pacientesApi.getById(wizard.pacienteId)
        .then(setPacienteData)
        .catch(() => setPacienteData(null));
    }
  }, [wizard.pacienteId]);

  const { citas, loading, pagina, limite, totalPaginas, totalCitas, cargarPagina, loadCitas } = useCitasPaginadas({
    fechaInicio: filtroFechaInicio,
    fechaFin: filtroFechaFin,
    especialidad: filtroEspecialidad,
    especialistaId: filtroEspecialista,
    estado: filtroEstado,
    searchPaciente: filtroPaciente,
  });

  useEffect(() => {
    especialistasApi.getAll({ activo: true })
      .then(setEspecialistas)
      .catch((e) => toast.error(e.message));
    especialistasApi.getEspecialidades()
      .then(setEspecialidades)
      .catch((e) => toast.error(e.message));
  }, []);

  const openWizard = () => {
    if (!requirePermission('crearCita')) return;
    setWizard({ ...INITIAL_WIZARD });
    pacienteSearch.setBusquedaPaciente('');
    pacienteSearch.setPacientesResult([]);
    setWizardErrors({});
    setPacienteData(null);
    setShowWizard(true);
  };

  if (loading) {
    return <PageSkeleton />;
  }

  return (
    <PaginaAdminCompacta titulo="Citas" descripcion="Gestión y control de citas médicas" accion={{ etiqueta: 'Nueva cita', onClick: openWizard }}>

      <AppointmentFilters
        filtroFechaInicio={filtroFechaInicio} filtroFechaFin={filtroFechaFin}
        filtroEspecialidad={filtroEspecialidad} filtroEspecialista={filtroEspecialista}
        filtroEstado={filtroEstado} filtroPaciente={filtroPaciente}
        especialidades={especialidades} especialistas={especialistas}
        onFechaInicioChange={setFiltroFechaInicio} onFechaFinChange={setFiltroFechaFin}
        onEspecialidadChange={setFiltroEspecialidad}
        onEspecialistaChange={(val) => {
          setFiltroEspecialista(val);
          if (val) { const esp = especialistas.find(es => es.especialista?.id === val); if (esp?.especialista?.especialidad) setFiltroEspecialidad(esp.especialista.especialidad); }
          else setFiltroEspecialidad('');
        }}
        onEstadoChange={setFiltroEstado} onPacienteChange={setFiltroPaciente} onFiltrar={() => cargarPagina(1)}
        onLimpiar={() => {
          setFiltroFechaInicio(''); setFiltroFechaFin('');
          setFiltroEspecialidad(''); setFiltroEspecialista('');
          setFiltroEstado(''); setFiltroPaciente('');
        }}
      />

      <section className="rounded-xl border border-neutral-200 bg-white shadow-sm" aria-label="Resultados de citas">
        <AppointmentTable
          citas={citas}
          expandedRecurrente={expandedRecurrente}
          onToggleExpand={(id) => { const s = new Set(expandedRecurrente); expandedRecurrente.has(id) ? s.delete(id) : s.add(id); setExpandedRecurrente(s); }}
          onOpenDetail={citaDetail.openDetail}
          onOpenModify={setCitaModify}
          onOpenCancel={citaCancel.openCancel}
          onReload={loadCitas}
        />
        <CitasPagination total={totalCitas} pagina={pagina} limite={limite} visibles={citas.length} totalPaginas={totalPaginas} onCambiar={cargarPagina} />
      </section>

      {/* --- Modals (keep inline for now to avoid massive refactor) --- */}

      {/* Wizard Modal */}
      {showWizard && (
        <WizardModal
          wizard={wizard} setWizard={setWizard}
          wizardErrors={wizardErrors} setWizardErrors={setWizardErrors}
          saving={saving} totalCitasAgendadas={totalCitasAgendadas}
          validateStep2={validateStep2}
          handleSaveAll={handleSaveAll}
          onClose={() => setShowWizard(false)} onSuccess={() => { setShowWizard(false); loadCitas(); }}
          especialistas={especialistas} especialidades={especialidades}
          pacienteSearch={pacienteSearch} pacienteQuick={pacienteQuick}
          pacienteData={pacienteData}
        />
      )}

      {/* Quick Paciente Modal */}
      {pacienteQuick.showQuickPaciente && (
        <DialogoModal tituloId="paciente-rapido-titulo" onClose={() => pacienteQuick.setShowQuickPaciente(false)} className="max-w-4xl">
            <div className="flex items-center justify-between p-6 border-b">
                <h2 id="paciente-rapido-titulo" className="text-lg font-bold">Registro rápido de pacientes</h2>
              <button aria-label="Cerrar registro rápido" onClick={() => pacienteQuick.setShowQuickPaciente(false)} className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                   <label htmlFor="paciente-rapido-tipo" className="block text-sm font-medium text-neutral-700 mb-1">Tipo de identificación</label>
                   <select id="paciente-rapido-tipo" name="tipoIdentificacion" value={pacienteQuick.quickPaciente.tipoIdentificacion} onChange={pacienteQuick.handleQuickChange} className="w-full border rounded-lg px-3 py-2 text-sm">
                    <option value="CEDULA">Cédula</option><option value="PASAPORTE">Pasaporte</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="paciente-rapido-identificacion" className="block text-sm font-medium text-neutral-700 mb-1">Número <span className="text-danger-600">*</span></label>
                  <TextoInput id="paciente-rapido-identificacion" name="numeroIdentificacion"
                    maxLength={limiteIdentificacion(pacienteQuick.quickPaciente.tipoIdentificacion)} value={pacienteQuick.quickPaciente.numeroIdentificacion}
                    onChange={pacienteQuick.handleQuickChange} onBlur={() => pacienteQuick.handleQuickBlur('numeroIdentificacion')}
                    aria-invalid={!!(pacienteQuick.quickTouched.numeroIdentificacion && pacienteQuick.quickErrors.numeroIdentificacion)}
                    aria-describedby="paciente-rapido-identificacion-estado"
                    className={cn('w-full border rounded-lg px-3 py-2 text-sm outline-hidden', pacienteQuick.quickTouched.numeroIdentificacion && pacienteQuick.quickErrors.numeroIdentificacion && 'border-danger-400')} />
                  <p id="paciente-rapido-identificacion-estado" role="status" className={cn('mt-1 min-h-4 text-xs', pacienteQuick.quickTouched.numeroIdentificacion && pacienteQuick.quickErrors.numeroIdentificacion ? 'text-danger-700' : 'text-neutral-600')}>
                    {(pacienteQuick.quickTouched.numeroIdentificacion && pacienteQuick.quickErrors.numeroIdentificacion) || pacienteQuick.avisoCedula}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">Nombres <span className="text-danger-600">*</span></label>
                  <TextoInput name="nombres" value={pacienteQuick.quickPaciente.nombres} onChange={pacienteQuick.handleQuickChange} onBlur={(e) => pacienteQuick.handleQuickBlur('nombres', e.target.value)} className={cn('w-full border rounded-lg px-3 py-2 text-sm outline-hidden', pacienteQuick.quickTouched?.nombres && pacienteQuick.quickErrors?.nombres && 'border-danger-400')} />
                  {pacienteQuick.quickTouched.nombres && pacienteQuick.quickErrors.nombres && <p className="mt-1 text-xs text-danger-700">{pacienteQuick.quickErrors.nombres}</p>}
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-700 mb-1">Apellidos <span className="text-danger-600">*</span></label>
                  <TextoInput name="apellidos" value={pacienteQuick.quickPaciente.apellidos} onChange={pacienteQuick.handleQuickChange} onBlur={(e) => pacienteQuick.handleQuickBlur('apellidos', e.target.value)} className={cn('w-full border rounded-lg px-3 py-2 text-sm outline-hidden', pacienteQuick.quickTouched?.apellidos && pacienteQuick.quickErrors?.apellidos && 'border-danger-400')} />
                  {pacienteQuick.quickTouched.apellidos && pacienteQuick.quickErrors.apellidos && <p className="mt-1 text-xs text-danger-700">{pacienteQuick.quickErrors.apellidos}</p>}
                </div>
                {([
                  ['fechaNacimiento', 'Fecha de nacimiento', 'date'],
                  ['telefono', 'Teléfono', 'tel'],
                  ['emergenciaNombre', 'Contacto de emergencia', 'text'],
                  ['emergenciaTelefono', 'Teléfono de emergencia', 'tel'],
                  ['emergenciaParentesco', 'Parentesco del contacto', 'text'],
                ] as const).map(([campo, label, type]) => {
                  const error = pacienteQuick.quickTouched[campo] && pacienteQuick.quickErrors[campo];
                  return (
                    <label key={campo} className="block text-sm font-medium text-neutral-700">
                      {label} <span className="text-danger-600">*</span>
                      <TextoInput type={type} name={campo} value={pacienteQuick.quickPaciente[campo]} onChange={pacienteQuick.handleQuickChange}
                        onBlur={() => pacienteQuick.handleQuickBlur(campo)} aria-invalid={!!error}
                        className={cn('mt-1 w-full rounded-lg border px-3 py-2 text-sm', error && 'border-danger-400')} />
                      {error && <span className="mt-1 block text-xs text-danger-700">{error}</span>}
                    </label>
                  );
                })}
              </div>
              <UbicacionSelector provincia={pacienteQuick.quickPaciente.provincia} canton={pacienteQuick.quickPaciente.canton} parroquia={pacienteQuick.quickPaciente.parroquia} zona={pacienteQuick.quickPaciente.zona} onChange={pacienteQuick.setQuickPacienteField} onBlur={pacienteQuick.handleQuickBlur} errors={pacienteQuick.quickErrors} touched={pacienteQuick.quickTouched} />
              <div>
                   <label htmlFor="paciente-rapido-direccion" className="block text-sm font-medium text-neutral-700 mb-1">Dirección</label>
                    <TextoArea id="paciente-rapido-direccion" name="direccion" value={pacienteQuick.quickPaciente.direccion} onChange={pacienteQuick.handleQuickChange} onBlur={() => pacienteQuick.handleQuickBlur('direccion')} rows={2} className="w-full border rounded-lg px-3 py-2 text-sm outline-hidden" />
                 {pacienteQuick.quickTouched.direccion && pacienteQuick.quickErrors.direccion && <p className="mt-1 text-xs text-danger-700">{pacienteQuick.quickErrors.direccion}</p>}
              </div>
              {pacienteQuick.errorGuardado && <p role="alert" className="text-sm text-danger-700">{pacienteQuick.errorGuardado}</p>}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-3 border-t p-4 sm:p-6">
              <button onClick={() => pacienteQuick.setShowQuickPaciente(false)} className="px-4 py-2 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50">Cancelar</button>
              <button onClick={pacienteQuick.handleQuickSave} disabled={pacienteQuick.savingQuick || pacienteQuick.verificandoCedula || pacienteQuick.cedulaRegistrada} className="px-4 py-2 text-sm font-medium text-white bg-primary-800 rounded-lg hover:bg-primary-900 disabled:opacity-50 flex items-center gap-2">
                {pacienteQuick.savingQuick ? <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" /> Guardando...</> : 'Guardar Paciente'}
              </button>
            </div>
        </DialogoModal>
      )}

      {/* Detail Modal */}
      {citaDetail.showDetail && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center pt-10 pb-10 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-xl mx-4">
            <div className="flex items-center justify-between p-6 border-b">
               <h2 className="text-lg font-bold">Detalle de la cita</h2>
              <button onClick={citaDetail.closeDetail} className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
            </div>
            <div className="flex border-b">
              <button onClick={() => hce.setDetailTab('cita')} className={cn('px-6 py-3 text-sm font-medium border-b-2 transition-colors', hce.detailTab === 'cita' ? 'border-primary-600 text-primary-600' : 'border-transparent text-neutral-500 hover:text-neutral-700')}>Cita</button>
              <button onClick={() => hce.setDetailTab('hce')} className={cn('px-6 py-3 text-sm font-medium border-b-2 transition-colors', hce.detailTab === 'hce' ? 'border-primary-600 text-primary-600' : 'border-transparent text-neutral-500 hover:text-neutral-700')}>Historia Clínica</button>
            </div>
            {hce.detailTab === 'cita' ? (
              <div>
                <div className="p-6 space-y-3">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div><span className="block text-neutral-500 font-medium">Paciente</span><span className="text-neutral-900">{citaDetail.showDetail.paciente?.nombres} {citaDetail.showDetail.paciente?.apellidos}</span></div>
                    <div><span className="block text-neutral-500 font-medium">Identificación</span><span className="text-neutral-900">{citaDetail.showDetail.paciente?.numeroIdentificacion}</span></div>
                    <div><span className="block text-neutral-500 font-medium">Edad</span><span className="text-neutral-900">{citaDetail.showDetail.paciente?.fechaNacimiento ? calcEdadCita(citaDetail.showDetail.paciente.fechaNacimiento) : '-'}</span></div>
                    <div><span className="block text-neutral-500 font-medium">Especialista</span><span className="text-neutral-900">{citaDetail.showDetail.especialista?.nombres} {citaDetail.showDetail.especialista?.apellidos}</span></div>
                    <div><span className="block text-neutral-500 font-medium">Especialidad</span><span className="text-neutral-900">{citaDetail.showDetail.especialidad}</span></div>
                    <div><span className="block text-neutral-500 font-medium">Fecha</span><span className="text-neutral-900">{formatDate(citaDetail.showDetail.fecha)}</span></div>
                    <div><span className="block text-neutral-500 font-medium">Horario</span><span className="text-neutral-900">{citaDetail.showDetail.horaInicio} - {citaDetail.showDetail.horaFin}</span></div>
                    <div><span className="block text-neutral-500 font-medium">Estado</span><span className={cn('px-2 py-0.5 rounded-full text-xs font-medium inline-block', getEstadoCitaColor(citaDetail.showDetail.estado))}>{etiquetaEstadoCita(citaDetail.showDetail.estado)}</span></div>
                    <div><span className="block text-neutral-500 font-medium">Lugar</span><span className="text-neutral-900">{citaDetail.showDetail.lugar || '-'}</span></div>
                  </div>
                  <EstadoConfirmacionesCita envios={citaDetail.showDetail.enviosConfirmacion} />
                </div>
                <div className="flex items-center justify-end p-6 border-t">
                  <button onClick={citaDetail.closeDetail} className="px-4 py-2 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50">Cerrar</button>
                </div>
              </div>
            ) : (
              <div className="p-6">
                {hce.hceLoading ? <div className="flex items-center justify-center py-12"><div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500" /></div>
                : hce.hceData && hce.hceData.consultasHCE?.length > 0 ? (
                  <div className="space-y-4">
                    <span className="block text-sm font-medium text-neutral-700">Total consultas: <strong>{hce.hceData.consultasHCE.length}</strong></span>
                    {hce.hceData.consultasHCE.map((c: any) => (
                      <div key={c.id} className="bg-neutral-50 rounded-lg p-4 border">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-semibold text-neutral-500">{formatDate(c.createdAt)}</span>
                          <span className="px-2 py-0.5 rounded text-xs font-medium bg-info-50 text-info-700">{c.especialista?.especialidad || '-'}</span>
                        </div>
                        <p className="text-sm font-medium text-neutral-800 mt-1">{c.motivoConsulta || 'Consulta sin motivo especificado'}</p>
                      </div>
                    ))}
                    <div className="pt-3 border-t">
                      <Link href={`${ROUTES.admin.hceEspecialistas}/${citaDetail.showDetail.especialistaId || citaDetail.showDetail.especialista?.id}/pacientes/${citaDetail.showDetail.pacienteId || citaDetail.showDetail.paciente?.id}`} className="text-sm text-primary-600 hover:text-primary-700 inline-flex items-center gap-1">
                        Ver historia completa <ArrowRight size={14} />
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="py-12 text-center"><p className="text-sm text-neutral-500">Sin historial clínico disponible</p></div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {citaModify && (
        <ModificarCitaModal
          cita={citaModify}
          onClose={() => setCitaModify(null)}
          onSuccess={loadCitas}
        />
      )}

      {/* Cancel Modal */}
      {citaCancel.showCancel && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center pt-10 pb-10 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4">
            <div className="flex items-center justify-between p-6 border-b">
               <h2 className="text-lg font-bold text-danger-600">Cancelar cita</h2>
              <button onClick={citaCancel.closeCancel} className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-neutral-600">¿Está seguro de cancelar la cita de <strong>{citaCancel.showCancel.paciente?.nombres} {citaCancel.showCancel.paciente?.apellidos}</strong> del {formatDate(citaCancel.showCancel.fecha)} a las {citaCancel.showCancel.horaInicio}?</p>
              <div><label className="block text-sm font-medium text-neutral-700 mb-1">Motivo de cancelación</label><TextoArea value={citaCancel.cancelMotivo} onChange={(e) => citaCancel.setCancelMotivo(e.target.value)} rows={3} className="w-full border rounded-lg px-3 py-2 text-sm outline-hidden focus:ring-2 focus:ring-primary-500" placeholder="Indique el motivo..." /></div>
            </div>
            <div className="flex items-center justify-end gap-3 p-6 border-t">
              <button onClick={citaCancel.closeCancel} className="px-4 py-2 text-sm font-medium text-neutral-700 bg-white border border-neutral-300 rounded-lg hover:bg-neutral-50">Volver</button>
              <button onClick={() => citaCancel.handleCancel(loadCitas)} className="px-4 py-2 text-sm font-medium text-white bg-danger-600 rounded-lg hover:bg-danger-700">Confirmar Cancelación</button>
            </div>
          </div>
        </div>
      )}
    </PaginaAdminCompacta>
  );
}
