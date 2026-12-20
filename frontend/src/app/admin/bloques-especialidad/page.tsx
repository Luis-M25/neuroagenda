'use client';

import { useState } from 'react';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import Image from 'next/image';
import { Check, Stethoscope, User } from 'lucide-react';
import { toast } from 'sonner';
import { useCarga } from '@/hooks/useCarga';
import { especialistasApi } from '@/lib/api-client';
import { nombreVisible } from '@/lib/nombres-persona';
import { cantidadConUnidad, cn, getEstadoEspecialistaColor } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { confirmar } from '@/components/ui/confirmar';
import { CitasPendientesAlert } from '@/components/calendario/CitasPendientesAlert';
import { useCitasPendientes } from '@/components/calendario/bloqueo/citas-pendientes';
import { ModalSuspension, type DatosSuspension } from '../components/ModalSuspension';
import { solicitudCambioEstado } from '../hooks/cambio-estado';
import { ESTADO_LABEL, ModalCambiarEstado, type NuevoEstado } from './ModalCambiarEstado';

const datos = (e: any) => e.especialista || e;

export default function BloquesEspecialidadPage() {
  const [especialidad, setEspecialidad] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [suspendiendo, setSuspendiendo] = useState(false);
  const [objetivo, setObjetivo] = useState<any>(null);
  const citas = useCitasPendientes();
  // Se cargan todos: una especialidad con todo su personal suspendido debe poder reactivarse.
  const { datos: todos, cargando, recargar } = useCarga<any[]>(
    'bloques-especialidad', () => especialistasApi.getAll(), { alError: (e) => toast.error(e.message) });

  const especialidades = Array.from(new Set((todos ?? []).map((e) => datos(e).especialidad).filter(Boolean))).sort() as string[];
  const especialistas = (todos ?? []).filter((e) => datos(e).especialidad === especialidad);
  const seleccionados = especialistas.filter((e) => selectedIds.has(e.id));
  const habilitados = seleccionados.filter((e) => (datos(e).estado || 'HABILITADO') === 'HABILITADO');
  const inactivos = seleccionados.filter((e) => !habilitados.includes(e));

  const terminar = () => {
    setSuspendiendo(false);
    setObjetivo(null);
    setSelectedIds(new Set());
    recargar();
  };

  const toggleSelect = (id: string) => setSelectedIds((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  const suspenderSeleccionados = ({ desde, hasta, motivo }: DatosSuspension) => citas.intentar(solicitudCambioEstado({
    especialistas: habilitados, estado: 'SUSPENDIDO_TEMPORAL', desde, hasta, motivo,
    mensaje: `Suspensión temporal aplicada a ${cantidadConUnidad(habilitados.length, 'especialista', 'especialistas')}.`,
    onExito: terminar,
  }));

  const guardarEstado = ({ estado, desde, hasta, motivo }: NuevoEstado) => citas.intentar(solicitudCambioEstado({
    especialistas: [objetivo], estado, desde, hasta, motivo, mensaje: 'Estado actualizado', onExito: terminar,
  }));

  const reactivarSeleccionados = async () => {
    const cantidad = cantidadConUnidad(inactivos.length, 'especialista', 'especialistas');
    if (!await confirmar({ titulo: 'Reactivar especialistas', mensaje: `¿Está seguro de reactivar a ${cantidad}?`, confirmar: 'Reactivar' })) return;
    citas.intentar(solicitudCambioEstado({
      especialistas: inactivos, estado: 'HABILITADO', mensaje: `Se reactivó a ${cantidad}.`, onExito: terminar,
    }));
  };

  if (cargando && !todos) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Bloques por especialidad" description="Gestión de suspensiones por especialidad" />

      <div>
        <h2 className="text-sm font-semibold text-neutral-600 uppercase tracking-wide mb-3">Especialidades</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {especialidades.map((esp) => (
            <button
              key={esp}
              onClick={() => { setEspecialidad(esp === especialidad ? null : esp); setSelectedIds(new Set()); }}
              className={cn('flex items-center gap-3 px-4 py-3 rounded-xl border text-sm font-medium transition-all text-left',
                especialidad === esp
                  ? 'border-primary-500 bg-primary-50 text-primary-700 shadow-sm'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:shadow-sm')}
            >
              <Stethoscope size={20} className={cn(especialidad === esp ? 'text-primary-600' : 'text-neutral-400')} />
              <span className="truncate">{esp}</span>
              {especialidad === esp && <Check size={16} className="ml-auto text-primary-600 shrink-0" />}
            </button>
          ))}
        </div>
      </div>

      {especialidad && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-neutral-900">
              Especialistas en <span className="text-primary-600">{especialidad}</span>
              <span className="ml-2 text-sm font-normal text-neutral-500">({especialistas.length})</span>
            </h2>
            <div className="flex items-center gap-2">
              {habilitados.length > 0 && (
                <button onClick={() => setSuspendiendo(true)}
                  className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors text-sm">
                  Suspender seleccionados ({habilitados.length})
                </button>
              )}
              {inactivos.length > 0 && (
                <button onClick={reactivarSeleccionados}
                  className="px-4 py-2 bg-success-600 text-white rounded-lg hover:bg-success-700 transition-colors text-sm">
                  Reactivar seleccionados ({inactivos.length})
                </button>
              )}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-neutral-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-neutral-500 border-b bg-neutral-50">
                    <th className="p-4 w-10">
                      <input type="checkbox" aria-label="Seleccionar todos" className="rounded border-neutral-300"
                        checked={especialistas.length > 0 && seleccionados.length === especialistas.length}
                        onChange={(e) => setSelectedIds(new Set(e.target.checked ? especialistas.map((x) => x.id) : []))} />
                    </th>
                    <th className="p-4 font-medium">Nombre</th>
                    <th className="p-4 font-medium">Identificación</th>
                    <th className="p-4 font-medium">Estado</th>
                    <th className="p-4 font-medium">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {especialistas.map((e) => {
                    const esp = datos(e);
                    return (
                      <tr key={e.id} className="border-b last:border-0 hover:bg-neutral-50">
                        <td className="p-4">
                          <input type="checkbox" aria-label={`Seleccionar a ${nombreVisible(esp)}`} className="rounded border-neutral-300"
                            checked={selectedIds.has(e.id)} onChange={() => toggleSelect(e.id)} />
                        </td>
                        <td className="p-4 font-medium text-neutral-900">
                          <div className="flex items-center gap-3">
                            {esp.fotoUrl ? (
                              <Image src={esp.fotoUrl} alt="" width={32} height={32} className="w-8 h-8 rounded-full object-cover" />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-primary-100 flex items-center justify-center">
                                <User className="w-4 h-4 text-primary-600" />
                              </div>
                            )}
                            <span>{nombreVisible(esp)}</span>
                          </div>
                        </td>
                        <td className="p-4 text-neutral-600">{esp.numeroIdentificacion || '-'}</td>
                        <td className="p-4">
                          <span className={cn('px-2 py-1 rounded-full text-xs font-medium', getEstadoEspecialistaColor(esp.estado))}>
                            {ESTADO_LABEL[esp.estado] || esp.estado}
                          </span>
                        </td>
                        <td className="p-4">
                          <button onClick={() => setObjetivo(e)}
                            className="px-3 py-1.5 text-xs font-medium text-orange-600 bg-orange-50 hover:bg-orange-100 rounded-lg transition-colors">
                            Cambiar estado
                          </button>
                          <BotonRegistro entidad="Especialista" id={e.id} titulo={`especialista ${nombreVisible(esp)}`} datos={esp} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {suspendiendo && (
        <ModalSuspension
          titulo="Suspensión grupal"
          descripcion={`Se aplicará una suspensión temporal a ${cantidadConUnidad(habilitados.length, 'especialista', 'especialistas')}.`}
          textoBoton="Suspender temporalmente"
          enviando={citas.procesando}
          onCerrar={() => setSuspendiendo(false)}
          onSuspender={suspenderSeleccionados}
        />
      )}
      {objetivo && (
        <ModalCambiarEstado especialista={objetivo} enviando={citas.procesando} onCerrar={() => setObjetivo(null)} onGuardar={guardarEstado} />
      )}
      <CitasPendientesAlert control={citas} />
    </div>
  );
}
