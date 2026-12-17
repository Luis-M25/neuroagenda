'use client';

import { useState, useEffect } from 'react';
import { calendarioApi, especialistasApi, citasApi, ApiError } from '@/lib/api-client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { X, ShieldAlert, AlertCircle, Users, CheckCircle2, Ban } from 'lucide-react';
import { TextoInput } from '@/components/forms/CampoConContador';
import { CitasPendientesAlert } from './CitasPendientesAlert';
import { afectacion, useCitasPendientes } from './bloqueo/citas-pendientes';
import { SeleccionEspecialistas } from './bloqueo/SeleccionEspecialistas';
import { BloqueosDelDia } from './bloqueo/BloqueosDelDia';

interface Props {
  fecha: string;
  especialistas: any[];
  onClose: () => void;
  onComplete: () => void;
}

function fechaLabel(fecha: string): string {
  return new Date(`${fecha}T12:00:00`).toLocaleDateString('es-EC', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

const PESTANA = 'px-4 py-2.5 text-sm font-medium border-b-2 transition-colors';
const pestana = (activa: boolean) => cn(PESTANA, activa
  ? 'border-primary-600 text-primary-700'
  : 'border-transparent text-neutral-500 hover:text-neutral-700');

export default function BloquearDiaModal({ fecha, especialistas, onClose, onComplete }: Props) {
  const [mode, setMode] = useState<'completo' | 'especialistas'>('completo');
  const [citasPorEspecialista, setCitasPorEspecialista] = useState<Record<string, number>>({});
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [descripcion, setDescripcion] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [yaBloqueado, setYaBloqueado] = useState(false);
  const citas = useCitasPendientes();
  const enviando = citas.procesando || saving;

  useEffect(() => {
    const loadData = async () => {
      try {
        const [data, bloqueos] = await Promise.all([
          citasApi.getAll({ fechaInicio: fecha, fechaFin: fecha }),
          calendarioApi.getDiasBloqueados(fecha, fecha),
        ]);
        const map: Record<string, number> = {};
        for (const c of data) {
          if (!['CANCELADA', 'REAGENDADA', 'ATENDIDA', 'NO_ASISTIO'].includes(c.estado)) {
            const espId = (c as any).especialista?.id || c.especialistaId;
            if (espId) map[espId] = (map[espId] || 0) + 1;
          }
        }
        setCitasPorEspecialista(map);

        if (Array.isArray(bloqueos) && bloqueos.length > 0) {
          setYaBloqueado(true);
          setDescripcion(bloqueos[0].motivo || '');
        }
      } catch {
        setCitasPorEspecialista({});
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [fecha]);

  const bloquearDiaCompleto = () => {
    if (!descripcion.trim()) {
      toast.error('Ingrese un motivo para el bloqueo');
      return;
    }
    citas.intentar({
      accion: 'bloquear',
      motivo: descripcion.trim(),
      afecta: afectacion(null, fecha, fecha),
      enviar: async ({ cancelarCitas, motivo }) => {
        const result = await calendarioApi.bloquearDia({ fecha, motivo: motivo ?? descripcion.trim(), cancelarCitas });
        // El calendario responde con la lista en lugar de un error; se trata igual que los demás bloqueos.
        if (result?.requiereAccion) {
          throw new ApiError({ statusCode: 400, codigo: 'CITAS_PENDIENTES', citas: result.citasAfectadas, message: result.mensaje });
        }
        toast.success('Día bloqueado correctamente');
        onComplete();
      },
    });
  };

  const bloquearEspecialistas = () => {
    if (!descripcion.trim()) {
      toast.error('Ingrese el motivo del bloqueo');
      return;
    }
    if (selectedIds.size === 0) {
      toast.error('Seleccione al menos un especialista');
      return;
    }
    const especialistaIds = Array.from(selectedIds);
    citas.intentar({
      accion: 'bloquear',
      motivo: descripcion.trim(),
      afecta: afectacion(especialistaIds, fecha, fecha),
      enviar: async ({ cancelarCitas, motivo }) => {
        await especialistasApi.createBloqueoGrupal({
          nombre: `Bloqueo ${fecha}`,
          descripcion: motivo ?? descripcion.trim(),
          fechaInicio: fecha,
          fechaFin: fecha,
          especialistaIds,
          cancelarCitas,
        });
        toast.success('Especialistas bloqueados correctamente');
        onComplete();
      },
    });
  };

  const handleDesbloquearDia = async () => {
    setSaving(true);
    try {
      const bloqueos = await calendarioApi.getDiasBloqueados(fecha, fecha);
      if (Array.isArray(bloqueos) && bloqueos.length > 0) {
        await calendarioApi.eliminarBloqueo(bloqueos[0].id);
        toast.success('Día desbloqueado');
        onComplete();
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const botonCancelar = (
    <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-neutral-600 bg-white border border-neutral-200 rounded-lg hover:bg-neutral-50">
      Cancelar
    </button>
  );

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40" onClick={onClose}>
        <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl max-h-[92vh] overflow-hidden flex flex-col" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between p-5 border-b bg-neutral-50">
            <div>
              <h3 className="text-base font-semibold text-neutral-900 flex items-center gap-2">
                <ShieldAlert size={18} className="text-primary-600" />
                {yaBloqueado ? 'Día bloqueado' : 'Bloquear día'}
              </h3>
              <p className="text-xs text-neutral-500 mt-0.5">{fechaLabel(fecha)}</p>
            </div>
            <button onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-neutral-200 text-neutral-500">
              <X size={20} />
            </button>
          </div>

          <div className="flex border-b bg-neutral-50 px-5">
            <button onClick={() => setMode('completo')} className={pestana(mode === 'completo')}>
              <Ban size={16} className="inline mr-1.5" />
              Bloqueo completo del día
            </button>
            <button onClick={() => setMode('especialistas')} className={pestana(mode === 'especialistas')}>
              <Users size={16} className="inline mr-1.5" />
              Bloquear especialistas
            </button>
          </div>

          <div className="p-5 overflow-y-auto space-y-4">
            {loading ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary-500" />
              </div>
            ) : (
              <>
                <div className="aviso aviso-info p-3 flex items-start gap-2">
                  <AlertCircle size={18} className="text-info-600 shrink-0 mt-0.5" />
                  <p className="text-sm text-info-700">
                    {mode === 'completo'
                      ? 'Bloqueará el día completo para la creación de nuevas citas. Los pacientes no podrán agendar citas en esta fecha.'
                      : 'Seleccione los especialistas cuya disponibilidad desea bloquear para este día.'}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-600 mb-1">Motivo del bloqueo <span className="text-danger-600">*</span></label>
                  <TextoInput type="text" value={descripcion} onChange={(e) => setDescripcion(e.target.value)}
                    placeholder={mode === 'completo' ? 'Ej.: Feriado, mantenimiento o capacitación general' : 'Ej.: Capacitación o reunión médica'}
                    className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm"
                    disabled={mode === 'completo' && yaBloqueado} aria-required="true" />
                </div>

                {mode === 'especialistas' ? (
                  <>
                    <BloqueosDelDia key={fecha} fecha={fecha} />
                    <SeleccionEspecialistas especialistas={especialistas} seleccionados={selectedIds}
                      onCambiar={setSelectedIds} citasPorEspecialista={citasPorEspecialista} />
                    <div className="flex justify-end pt-2 gap-2">
                      {botonCancelar}
                      <button onClick={bloquearEspecialistas} disabled={selectedIds.size === 0 || !descripcion.trim() || enviando}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-800 text-white text-sm font-medium rounded-lg hover:bg-primary-900 disabled:opacity-50 transition-colors">
                        <CheckCircle2 size={16} />
                        {enviando ? 'Bloqueando...' : 'Bloquear especialistas'}
                      </button>
                    </div>
                  </>
                ) : yaBloqueado ? (
                  <div className="aviso aviso-advertencia p-4">
                    <div className="flex items-start gap-3">
                      <AlertCircle size={18} className="text-warning-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-medium text-warning-900">Este día ya está bloqueado</p>
                        <p className="text-xs text-warning-700 mt-1">El día seleccionado tiene un bloqueo activo. Puede desbloquearlo para permitir nuevas citas.</p>
                      </div>
                    </div>
                    <button onClick={handleDesbloquearDia} disabled={saving}
                      className="mt-3 inline-flex items-center gap-2 px-4 py-2 bg-warning-600 text-white text-sm font-medium rounded-lg hover:bg-warning-700 disabled:opacity-50">
                      {saving ? 'Procesando...' : 'Desbloquear día'}
                    </button>
                  </div>
                ) : (
                  <div className="flex justify-end pt-2 gap-2">
                    {botonCancelar}
                    <button onClick={bloquearDiaCompleto} disabled={!descripcion.trim() || enviando}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-800 text-white text-sm font-medium rounded-lg hover:bg-primary-900 disabled:opacity-50 transition-colors">
                      <Ban size={16} />
                      {enviando ? 'Bloqueando...' : 'Bloquear día completo'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
      <CitasPendientesAlert control={citas} />
    </>
  );
}
