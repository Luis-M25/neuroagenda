'use client';

import { useEffect, useState } from 'react';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { useCarga } from '@/hooks/useCarga';
import { reportesApi, citasApi, hceApi } from '@/lib/api-client';
import { toast } from 'sonner';
import { ROUTES } from '@/lib/routes';
import { getUser } from '@/lib/auth';
import { cn, etiquetaEstadoCita, formatDate, formatDateEs, hoyEcuador } from '@/lib/utils';
import type { DashboardData } from '@/types/api';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { EmptyState } from '@/components/ui/empty-state';
import { PageSkeleton } from '@/components/ui/skeleton';
import { FiltroFechasDashboard, type RangoDashboard } from '@/components/shared/FiltroFechasDashboard';
import { ReagendarModal } from './components/ReagendarModal';
import {
  CalendarDays, Users, Activity, Clock, ChevronLeft, ChevronRight,
  Eye, X, CalendarClock, XCircle, UserX, Unlock, FileText, Stethoscope,
  ArrowRight, RotateCcw,
} from 'lucide-react';
import { confirmar } from '@/components/ui/confirmar'; import { nombreVisible } from '@/lib/nombres-persona';
import CancelarCitaModal from '@/components/calendario/CancelarCitaModal';
import { useCitaCancel } from './hooks/useCitaCancel';

const STATUS_MAP: Record<string, { variant: 'warning' | 'info' | 'purple' | 'success' | 'neutral' | 'danger' | 'orange' }> = {
  PENDIENTE: { variant: 'warning' },
  CONFIRMADA: { variant: 'info' },
  EN_ESPERA: { variant: 'purple' },
  EN_ATENCION: { variant: 'success' },
  ATENDIDA: { variant: 'neutral' },
  NO_ASISTIO: { variant: 'orange' },
  CANCELADA: { variant: 'danger' },
};

export default function AdminDashboard() {
  const router = useRouter();
  const user = getUser();
  useEffect(() => {
    if (user?.rol === 'AUDITOR') {
      router.replace(ROUTES.auditor.dashboard);
    }
  }, [user, router]);

  const [rango, setRango] = useState<RangoDashboard>(() => {
    const hoy = hoyEcuador();
    return { fechaInicio: hoy, fechaFin: hoy };
  });
  const { fechaInicio, fechaFin } = rango;
  const { datos: panel, error, cargando: loading, recargar } = useCarga(`${fechaInicio}|${fechaFin}`, () => {
    const filtros = { fechaInicio, fechaFin };
    return Promise.all([reportesApi.getDashboard(filtros), citasApi.getAll(filtros)]);
  });
  const stats: DashboardData | null = panel?.[0] ?? null;
  const citas: any[] = Array.isArray(panel?.[1]) ? panel[1] : [];
  const [detailCita, setDetailCita] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'estado' | 'hce'>('estado');
  const [hceData, setHceData] = useState<any>(null);
  const [loadingHce, setLoadingHce] = useState(false);
  const [reagendarCita, setReagendarCita] = useState<any | null>(null);

  const citaCancel = useCitaCancel();
  const handleNoAsistio = async (cita: any) => {
    if (!await confirmar({ titulo: '¿Registrar la inasistencia a esta cita?', mensaje: 'La inasistencia cuenta para el bloqueo del paciente.', confirmar: 'Registrar inasistencia', peligro: true })) return;
    try {
      await citasApi.updateEstado(cita.id, { estado: 'NO_ASISTIO' });
      toast.success('Inasistencia registrada.');
      recargar();
    } catch (e: any) { toast.error(e.message); }
  };
  const handleLiberar = async (cita: any) => {
    if (!await confirmar({ titulo: '¿Liberar el horario de esta cita cancelada?', mensaje: 'El horario quedará disponible para nuevas citas.', confirmar: 'Liberar horario' })) return;
    try {
      await citasApi.liberarHorario(cita.id);
      toast.success('Horario liberado');
      recargar();
    } catch (e: any) { toast.error(e.message); }
  };

  const openDetail = async (cita: any) => {
    setDetailCita(cita);
    setActiveTab('estado');
    setHceData(null);
    setLoadingHce(true);
    try {
      const cons = await hceApi.getHistorialPaciente(cita.pacienteId);
      setHceData(cons);
    } catch { setHceData(null); }
    finally { setLoadingHce(false); }
  };

  const estados = ['PENDIENTE', 'CONFIRMADA', 'EN_ESPERA', 'EN_ATENCION', 'ATENDIDA', 'NO_ASISTIO', 'CANCELADA'];
  const groupedByEstado: Record<string, any[]> = {};
  for (const est of estados) groupedByEstado[est] = citas.filter((c: any) => c.estado === est);

  const variosDias = fechaInicio !== fechaFin;
  const periodo = variosDias ? `${formatDateEs(fechaInicio)} – ${formatDateEs(fechaFin)}` : formatDateEs(fechaInicio);

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader title="Panel principal" description={periodo} />
      <FiltroFechasDashboard rango={rango} onChange={(nuevo) => { setRango(nuevo); recargar(); }} />
      {loading ? <div role="status" aria-label="Cargando citas"><PageSkeleton /></div> : error ? (
        <p role="alert" className="text-sm text-danger-700">No se pudieron cargar las citas. Pulse Filtrar para reintentar.</p>
      ) : <>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {[
          { icon: CalendarDays, label: variosDias ? 'Citas del período' : 'Citas del día', value: stats?.total || 0 },
          { icon: Stethoscope, label: 'Especialistas con citas', value: stats?.especialistasConCitas || 0 },
          { icon: Users, label: 'Total especialistas', value: stats?.totalEspecialistas || 0 },
          { icon: Activity, label: 'Pacientes con citas', value: stats?.pacientesConCitas || 0 },
          { icon: Users, label: 'Total pacientes', value: stats?.totalPacientes || 0 },
          { icon: Clock, label: 'Atendidas', value: stats?.atendidas || 0 },
        ].map((kpi, i) => (
          <Card key={i} className="flex min-w-0 flex-col items-start gap-1 min-[400px]:flex-row min-[400px]:items-center min-[400px]:gap-3" padding="sm" hover>
            <div className="w-9 h-9 rounded-xl bg-primary-50 flex items-center justify-center shrink-0">
              <kpi.icon size={18} className="text-primary-500" />
            </div>
            <div className="min-w-0 wrap-break-word">
              <p className="text-lg font-bold text-neutral-900">{kpi.value}</p>
              <p className="text-[11px] text-neutral-500 leading-tight">{kpi.label}</p>
            </div>
          </Card>
        ))}
      </div>

      {/* Citas by status */}
      <div className="space-y-3">
        {estados.map((est) => {
          const items = groupedByEstado[est] || [];
          if (items.length === 0) return null;
          const badge = STATUS_MAP[est] || { variant: 'neutral' as const };
          return (
            <Card key={est} padding="none">
              <div className="px-5 py-3 border-b border-neutral-100 flex items-center gap-2 bg-neutral-50/50">
                <Badge variant={badge.variant}>{etiquetaEstadoCita(est)}</Badge>
                <span className="text-xs text-neutral-500">({items.length})</span>
              </div>
              <div className="overflow-x-auto">
                <table className="responsive-list-table w-full text-sm table-fixed" role="table" aria-label={`Citas: ${etiquetaEstadoCita(est)}`}>
                  <colgroup>
                    <col className="w-[9%]" />
                    <col className="w-[21%]" />
                    <col className="w-[17%]" />
                    <col className="w-[15%]" />
                    <col className="w-[18%]" />
                    <col className="w-[13%]" />
                  </colgroup>
                  <thead role="rowgroup">
                    <tr role="row" className="text-left border-b border-neutral-100 bg-neutral-50/50">
                      <th className="px-4 py-2.5 text-xs font-semibold text-neutral-500 uppercase tracking-wider">{variosDias ? 'Fecha y hora' : 'Hora'}</th>
                      <th className="px-4 py-2.5 text-xs font-semibold text-neutral-500 uppercase tracking-wider">Paciente</th>
                      <th className="px-4 py-2.5 text-xs font-semibold text-neutral-500 uppercase tracking-wider">Especialista</th>
                      <th className="px-4 py-2.5 text-xs font-semibold text-neutral-500 uppercase tracking-wider">Especialidad</th>
                      <th className="px-4 py-2.5 text-xs font-semibold text-neutral-500 uppercase tracking-wider">Motivo</th>
                      <th className="px-4 py-2.5 text-xs font-semibold text-neutral-500 uppercase tracking-wider text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody role="rowgroup">
                    {items.map((cita: any) => (
                      <tr role="row" key={cita.id} onClick={() => openDetail(cita)} className="border-t border-neutral-100 hover:bg-primary-50/30 cursor-pointer transition-colors">
                        <td role="cell" data-label={variosDias ? 'Fecha y hora' : 'Hora'} className="px-4 py-3 font-medium tabular-nums text-neutral-800">
                          {variosDias && <span className="block">{formatDate(cita.fecha)}</span>}{cita.horaInicio}
                        </td>
                        <td role="cell" data-label="Paciente" className="px-4 py-3 text-neutral-800">{nombreVisible(cita.paciente ?? {})}</td>
                        <td role="cell" data-label="Especialista" className="px-4 py-3 text-neutral-700">{nombreVisible(cita.especialista ?? {})}</td>
                        <td role="cell" data-label="Especialidad" className="px-4 py-3 text-neutral-600">{cita.especialidad}</td>
                        <td role="cell" data-label="Motivo" data-wide="" className="px-4 py-3 text-neutral-600">{cita.motivo || '-'}</td>
                        <td role="cell" data-wide="" className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex flex-wrap items-center justify-end gap-0.5">
                            {cita.estado !== 'CANCELADA' && (
                              <>
                                <button onClick={() => setReagendarCita(cita)} className="p-1.5 text-warning-600 hover:bg-warning-50 rounded-lg" title="Reagendar"><CalendarClock size={14} /></button>
                                <button onClick={() => citaCancel.openCancel(cita)} className="p-1.5 text-danger-500 hover:bg-danger-50 rounded-lg" title="Cancelar"><XCircle size={14} /></button>
                                {cita.estado !== 'ATENDIDA' && <button onClick={() => handleNoAsistio(cita)} className="p-1.5 text-orange-600 hover:bg-orange-50 rounded-lg" title="Registrar inasistencia"><UserX size={14} /></button>}
                              </>
                            )}
                            {cita.estado === 'CANCELADA' && !cita.slotLiberado && <button onClick={() => handleLiberar(cita)} className="p-1.5 text-success-500 hover:bg-success-50 rounded-lg" title="Liberar horario"><Unlock size={14} /></button>}
                            <button onClick={() => openDetail(cita)} className="p-1.5 text-neutral-400 hover:bg-neutral-100 rounded-lg" title="Ver"><Eye size={14} /></button>
                            <BotonRegistro entidad="Cita" id={cita.id} titulo={`cita de las ${cita.horaInicio}`} datos={cita} />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          );
        })}
      </div>

      {citas.length === 0 && (
        <EmptyState icon={<CalendarDays size={24} />} title="Sin citas en el período" description="No hay citas registradas entre las fechas seleccionadas." />
      )}
      </>}

      {/* Detail Modal */}
      {detailCita && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={() => setDetailCita(null)}>
          <div className="absolute inset-0 bg-black/40 backdrop-blur-xs animate-fade-in" />
          <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col animate-scale-in" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b border-neutral-100 bg-neutral-50/50">
              <div>
                <h2 className="text-base font-bold text-neutral-900">{nombreVisible(detailCita.paciente ?? {})}</h2>
                <p className="text-xs text-neutral-500">{detailCita.motivo} · {detailCita.horaInicio} - {detailCita.horaFin}</p>
              </div>
              <button onClick={() => setDetailCita(null)} className="p-2 hover:bg-neutral-100 rounded-lg text-neutral-400 hover:text-neutral-600"><X size={18} /></button>
            </div>

            <div className="flex border-b border-neutral-100">
              {(['estado', 'hce'] as const).map((tab) => (
                <button key={tab} onClick={() => setActiveTab(tab)}
                  className={cn('px-4 py-2.5 text-sm font-medium border-b-2 transition-colors', activeTab === tab ? 'border-primary-500 text-primary-600' : 'border-transparent text-neutral-500 hover:text-neutral-700')}>
                  {tab === 'estado' ? 'Estado' : 'Historia clínica'}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {activeTab === 'estado' ? (
                <>
                  <div className="grid grid-cols-2 gap-3 text-sm">
                    <div><p className="text-xs text-neutral-400">Especialista</p><p className="font-medium text-neutral-800">{nombreVisible(detailCita.especialista ?? {})}</p></div>
                    <div><p className="text-xs text-neutral-400">Especialidad</p><p className="font-medium text-neutral-800">{detailCita.especialidad}</p></div>
                    <div><p className="text-xs text-neutral-400">Lugar</p><p className="font-medium text-neutral-800">{detailCita.lugar || '-'}</p></div>
                    <div><p className="text-xs text-neutral-400">Teléfono</p><p className="font-medium text-neutral-800">{detailCita.paciente?.telefono || '-'}</p></div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {detailCita.estado !== 'CANCELADA' && detailCita.estado !== 'ATENDIDA' && (
                      <>
                        <Button variant="outline" size="sm" icon={<CalendarClock size={14} />} onClick={() => { setDetailCita(null); setReagendarCita(detailCita); }}>Reagendar</Button>
                        <Button variant="danger" size="sm" icon={<XCircle size={14} />} onClick={() => citaCancel.openCancel(detailCita)}>Cancelar</Button>
                        <Button variant="outline" size="sm" icon={<UserX size={14} />} onClick={() => handleNoAsistio(detailCita)}>Registrar inasistencia</Button>
                      </>
                    )}
                    {detailCita.estado === 'CANCELADA' && !detailCita.slotLiberado && (
                      <Button variant="secondary" size="sm" icon={<Unlock size={14} />} onClick={() => handleLiberar(detailCita)}>Liberar horario</Button>
                    )}
                  </div>
                </>
              ) : (
                loadingHce ? (
                  <div className="flex justify-center py-8"><div className="animate-spin h-6 w-6 border-2 border-primary-500 border-t-transparent rounded-full" /></div>
                ) : hceData && hceData.length > 0 ? (
                  <div className="space-y-3">
                    {hceData.map((cons: any) => (
                      <Card key={cons.id} padding="sm">
                        <div className="flex items-center justify-between mb-2">
                          <Badge variant={cons.estado === 'EN_CURSO' ? 'info' : 'success'}>{cons.estado || 'Sin estado'}</Badge>
                          <span className="text-xs text-neutral-400">{new Date(cons.createdAt).toLocaleDateString('es-EC')}</span>
                          <BotonRegistro entidad="ConsultaHCE" id={cons.id} titulo={'consulta'} datos={cons} />
                        </div>
                        {cons.motivoConsulta && <p className="text-sm text-neutral-700"><strong>Motivo:</strong> {cons.motivoConsulta}</p>}
                        {cons.diagnosticos?.length > 0 && (
                          <div className="mt-2 space-y-1">
                            <p className="text-xs font-medium text-neutral-500">Diagnósticos:</p>
                            {cons.diagnosticos.map((d: any) => (
                              <div key={d.id} className="flex items-center gap-2 text-xs">
                                <Badge size="sm" variant="purple">{d.tipo}</Badge>
                                <span className="font-medium">{d.codigoCIE10}</span>
                                <span className="text-neutral-500">{d.descripcion}</span>
                                <BotonRegistro entidad="Diagnostico" id={d.id} titulo={`diagnóstico ${d.codigoCIE10}`} datos={d} />
                              </div>
                            ))}
                          </div>
                        )}
                        <Link href={`${ROUTES.admin.hce}/especialistas/${cons.especialistaId}/pacientes/${cons.pacienteId}`}
                          className="inline-flex items-center gap-1 text-xs text-primary-600 hover:text-primary-700 mt-2">
                          Ver HCE completa <ArrowRight size={12} />
                        </Link>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <EmptyState icon={<FileText size={20} />} title="Sin historia clínica" description="No se encontraron registros clínicos de este paciente." />
                )
              )}
            </div>
          </div>
        </div>
      )}

      {citaCancel.showCancel && (
        <CancelarCitaModal citaId={citaCancel.showCancel.id} onClose={citaCancel.closeCancel}
          onConfirm={(motivo) => citaCancel.handleCancel(motivo, () => { setDetailCita(null); recargar(); })} />
      )}

      {reagendarCita && (
        <ReagendarModal
          cita={reagendarCita}
          onClose={() => setReagendarCita(null)}
          onSuccess={recargar}
        />
      )}
    </div>
  );
}
