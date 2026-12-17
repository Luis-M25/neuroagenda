'use client';

import { toast } from 'sonner';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { RotateCcw } from 'lucide-react';
import { useCarga } from '@/hooks/useCarga';
import { especialistasApi } from '@/lib/api/especialistas.api';
import { confirmar } from '@/components/ui/confirmar';
import { nombreVisible } from '@/lib/nombres-persona';
import { formatDate } from '@/lib/utils';
import type { BloqueoGrupal } from '@/types/api';

const dia = (fecha: string) => fecha.slice(0, 10);

function periodo(b: BloqueoGrupal) {
  if (!b.fechaFin) return `desde ${formatDate(b.fechaInicio)}, sin fecha de fin`;
  if (dia(b.fechaFin) === dia(b.fechaInicio)) return formatDate(b.fechaInicio);
  return `del ${formatDate(b.fechaInicio)} al ${formatDate(b.fechaFin)}`;
}

/** Bloqueos de especialistas vigentes en un día, para poder reactivarlos desde el calendario. */
export function BloqueosDelDia({ fecha }: { fecha: string }) {
  const { datos = [], recargar } = useCarga(`bloqueos-dia:${fecha}`, async () => {
    const bloqueos = await especialistasApi.getAllBloqueos();
    return bloqueos.filter((b) => dia(b.fechaInicio) <= fecha && (!b.fechaFin || dia(b.fechaFin) >= fecha));
  }, { alError: (e) => toast.error(e.message) });

  if (datos.length === 0) return null;

  const reactivar = async (b: BloqueoGrupal) => {
    const confirmado = await confirmar({
      titulo: '¿Reactivar a estos especialistas?',
      mensaje: `Se eliminará el bloqueo «${b.nombre}» completo (${periodo(b)}).`,
      confirmar: 'Reactivar',
    });
    if (!confirmado) return;
    try {
      await especialistasApi.deleteBloqueoGrupal(b.id);
      toast.success('Bloqueo eliminado correctamente');
      recargar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo eliminar el bloqueo');
    }
  };

  return (
    <section aria-label="Bloqueos vigentes este día" className="space-y-2 rounded-xl border border-neutral-200 p-3">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-neutral-600">Bloqueos vigentes este día</h4>
      {datos.map((b) => (
        <div key={b.id} className="flex items-start justify-between gap-3 border-t border-neutral-100 pt-2 text-sm">
          <div className="min-w-0">
            <p className="font-medium text-neutral-900">{b.descripcion || b.nombre}</p>
            <p className="text-xs text-neutral-500">
              {b.especialistas.map((e: any) => nombreVisible(e.especialista ?? e)).join(', ')} · {periodo(b)}
            </p>
          </div>
          <button type="button" onClick={() => reactivar(b)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-success-50 px-3 py-1.5 text-xs font-medium text-success-700 hover:bg-success-100">
            <RotateCcw size={14} /> Reactivar
          </button>
          <BotonRegistro entidad="BloqueoGrupal" id={b.id} titulo={`bloqueo ${b.nombre}`} datos={b} />
        </div>
      ))}
    </section>
  );
}
