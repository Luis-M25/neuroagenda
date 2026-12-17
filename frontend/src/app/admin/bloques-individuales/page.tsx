'use client';

import { useState } from 'react';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { Ban, CheckCircle, Clock, Search, ToggleLeft, ToggleRight } from 'lucide-react';
import { toast } from 'sonner';
import { useCarga } from '@/hooks/useCarga';
import { especialistasApi } from '@/lib/api-client';
import { coincidePersona } from '@/lib/busqueda-persona';
import { nombreVisible } from '@/lib/nombres-persona';
import { cn, formatDate, getEstadoEspecialistaColor } from '@/lib/utils';
import { PageHeader } from '@/components/ui/page-header';
import { confirmar } from '@/components/ui/confirmar';
import { TextoInput } from '@/components/forms/CampoConContador';
import { CitasPendientesAlert } from '@/components/calendario/CitasPendientesAlert';
import { useCitasPendientes } from '@/components/calendario/bloqueo/citas-pendientes';
import { ModalSuspension, type DatosSuspension } from '../components/ModalSuspension';
import { solicitudCambioEstado } from '../hooks/cambio-estado';

const ESTADO_LABEL: Record<string, string> = {
  HABILITADO: 'Habilitado',
  DESHABILITADO: 'Deshabilitado',
  SUSPENDIDO_TEMPORAL: 'Suspendido',
};

const datos = (e: any) => e.especialista || e;

export default function BloquesIndividualesPage() {
  const [busqueda, setBusqueda] = useState('');
  // Se muestran todos: quien se acaba de suspender debe seguir a la vista para poder reactivarlo.
  const [soloActivos, setSoloActivos] = useState(false);
  const [objetivo, setObjetivo] = useState<any>(null);
  const citas = useCitasPendientes();
  const { datos: especialistas, cargando, recargar } = useCarga<any[]>(
    `bloques-individuales:${soloActivos}`,
    () => especialistasApi.getAll(soloActivos ? { activo: true } : undefined),
    { conservarAnteriores: true, alError: (e) => toast.error(e.message) },
  );

  const filtrados = (especialistas ?? []).filter((e) => coincidePersona(datos(e), busqueda));

  const suspender = ({ desde, hasta, motivo }: DatosSuspension) => citas.intentar(solicitudCambioEstado({
    especialistas: [objetivo], estado: 'SUSPENDIDO_TEMPORAL', desde, hasta, motivo,
    mensaje: 'Especialista suspendido temporalmente',
    onExito: () => { setObjetivo(null); recargar(); },
  }));

  const reactivar = async (e: any) => {
    const confirmado = await confirmar({
      titulo: 'Reactivar especialista', mensaje: `¿Está seguro de reactivar a ${nombreVisible(datos(e))}?`, confirmar: 'Reactivar',
    });
    if (!confirmado) return;
    try {
      await especialistasApi.updateEstado(e.id, { estado: 'HABILITADO' });
      toast.success('Especialista reactivado');
      recargar();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo reactivar');
    }
  };

  if (cargando && !especialistas) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Bloques individuales" description="Suspender o reactivar especialistas de forma individual" />

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" size={18} />
          <TextoInput type="text" placeholder="Buscar por nombre o identificación..." value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-neutral-300 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-hidden" />
        </div>
        <button onClick={() => setSoloActivos((v) => !v)} aria-pressed={soloActivos}
          className={cn('flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors',
            soloActivos
              ? 'bg-success-50 text-success-700 border-success-200 hover:bg-success-100'
              : 'bg-neutral-50 text-neutral-600 border-neutral-300 hover:bg-neutral-100')}>
          {soloActivos ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
          Solo activos
        </button>
      </div>

      <div className="bg-white rounded-xl border border-neutral-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-neutral-500 border-b bg-neutral-50">
                <th className="p-4 font-medium">Nombre</th>
                <th className="p-4 font-medium">Identificación</th>
                <th className="p-4 font-medium">Especialidad</th>
                <th className="p-4 font-medium">Consultorio</th>
                <th className="p-4 font-medium">Sede</th>
                <th className="p-4 font-medium">Estado</th>
                <th className="p-4 font-medium">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtrados.map((e) => {
                const esp = datos(e);
                const estado = esp.estado || 'HABILITADO';
                return (
                  <tr key={e.id} className="border-b last:border-0 hover:bg-neutral-50">
                    <td className="p-4 font-medium text-neutral-900">{nombreVisible(esp)}</td>
                    <td className="p-4 text-neutral-600">{esp.numeroIdentificacion || '-'}</td>
                    <td className="p-4 text-neutral-600">{esp.especialidad || '-'}</td>
                    <td className="p-4 text-neutral-600">{esp.consultorioPredeterminado || '-'}</td>
                    <td className="p-4 text-neutral-600">{esp.sede || '-'}</td>
                    <td className="p-4">
                      <span className={cn('px-2.5 py-1 rounded-full text-xs font-medium', getEstadoEspecialistaColor(estado))}>
                        {ESTADO_LABEL[estado] || estado}
                      </span>
                      {estado === 'SUSPENDIDO_TEMPORAL' && esp.fechaInicioSuspension && (
                        <p className="mt-1 text-xs text-neutral-500">
                          {formatDate(esp.fechaInicioSuspension)} – {esp.fechaFinSuspension ? formatDate(esp.fechaFinSuspension) : 'sin fecha de fin'}
                        </p>
                      )}
                    </td>
                    <td className="p-4">
                      {estado === 'HABILITADO' ? (
                        <button onClick={() => setObjetivo(e)}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-orange-600 bg-orange-50 hover:bg-orange-100 rounded-lg transition-colors">
                          <Ban size={14} /> Suspender
                        </button>
                      ) : (
                        <button onClick={() => reactivar(e)}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-success-600 bg-success-50 hover:bg-success-100 rounded-lg transition-colors">
                          <CheckCircle size={14} /> Reactivar
                        </button>
                      )}
                      <BotonRegistro entidad="Especialista" id={e.id} titulo={`especialista ${nombreVisible(esp)}`} datos={esp} />
                    </td>
                  </tr>
                );
              })}
              {filtrados.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-12 text-center text-neutral-500">
                    <Clock className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
                    <p>No se encontraron especialistas</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {objetivo && (
        <ModalSuspension
          titulo="Suspender especialista"
          descripcion={<><span className="font-medium text-neutral-900">{nombreVisible(datos(objetivo))}</span> será suspendido temporalmente.</>}
          textoBoton="Suspender"
          enviando={citas.procesando}
          onCerrar={() => setObjetivo(null)}
          onSuspender={suspender}
        />
      )}
      <CitasPendientesAlert control={citas} />
    </div>
  );
}
