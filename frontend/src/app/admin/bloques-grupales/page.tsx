'use client';

import { useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useCarga } from '@/hooks/useCarga';
import { especialistasApi } from '@/lib/api-client';
import { cantidadConUnidad } from '@/lib/utils';
import type { BloqueoGrupal } from '@/types/api';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { confirmar } from '@/components/ui/confirmar';
import { CitasPendientesAlert } from '@/components/calendario/CitasPendientesAlert';
import { afectacion, useCitasPendientes } from '@/components/calendario/bloqueo/citas-pendientes';
import { FormularioBloqueo, type DatosFormulario } from './FormularioBloqueo';
import { ListaBloqueos } from './ListaBloqueos';

const FORMULARIO_VACIO: DatosFormulario = {
  nombre: '', descripcion: '', fechaInicio: '', fechaFin: '', indefinido: false, especialistaIds: [],
};

function datosDeBloqueo(b: BloqueoGrupal): DatosFormulario {
  return {
    nombre: b.nombre,
    descripcion: b.descripcion || '',
    fechaInicio: b.fechaInicio.slice(0, 10),
    fechaFin: b.fechaFin?.slice(0, 10) ?? '',
    indefinido: !b.fechaFin,
    especialistaIds: b.especialistas.map((e: any) => e.especialista?.id || e.id),
  };
}

export default function BloquesGrupalesPage() {
  const [formulario, setFormulario] = useState<{ id?: string; inicial: DatosFormulario } | null>(null);
  const citas = useCitasPendientes();
  const alError = (e: Error) => toast.error(e.message);
  // Cada consulta por separado: si falla la de especialistas, los bloqueos se siguen listando.
  const bloqueos = useCarga('bloqueos-grupales', () => especialistasApi.getAllBloqueos(), { alError });
  const especialistas = useCarga<any[]>('bloqueos-grupales:especialistas', () => especialistasApi.getAll(), { alError });
  const especialidades = useCarga('bloqueos-grupales:especialidades', () => especialistasApi.getEspecialidades(), { alError });

  const guardar = (datos: DatosFormulario) => {
    const id = formulario?.id;
    const fechaFin = datos.indefinido ? undefined : datos.fechaFin;
    citas.intentar({
      accion: 'bloquear',
      motivo: datos.descripcion.trim(),
      afecta: afectacion(datos.especialistaIds, datos.fechaInicio, fechaFin),
      enviar: async ({ cancelarCitas, motivo }) => {
        const cuerpo = {
          nombre: datos.nombre.trim(),
          descripcion: (motivo ?? datos.descripcion).trim() || undefined,
          fechaInicio: datos.fechaInicio,
          fechaFin,
          especialistaIds: datos.especialistaIds,
          cancelarCitas,
        };
        if (id) await especialistasApi.updateBloqueoGrupal(id, cuerpo);
        else await especialistasApi.createBloqueoGrupal(cuerpo);
        toast.success(id ? 'Bloqueo grupal actualizado exitosamente' : 'Bloqueo grupal creado exitosamente');
        setFormulario(null);
        bloqueos.recargar();
      },
    });
  };

  const reactivar = async (b: BloqueoGrupal) => {
    const confirmado = await confirmar({
      titulo: 'Reactivar especialistas',
      mensaje: `Se eliminará el bloqueo «${b.nombre}», que afecta a ${cantidadConUnidad(b.especialistas.length, 'especialista', 'especialistas')}.`,
      confirmar: 'Reactivar',
    });
    if (!confirmado) return;
    try {
      await especialistasApi.deleteBloqueoGrupal(b.id);
      toast.success('Bloqueo eliminado correctamente');
      bloqueos.recargar();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'No se pudo eliminar el bloqueo');
    }
  };

  if (bloqueos.cargando && !bloqueos.datos) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Bloques grupales" description="Gestión de bloqueos grupales de especialistas" actions={
        <Button onClick={() => setFormulario({ inicial: FORMULARIO_VACIO })} icon={<Plus size={18} />}>Nuevo bloqueo</Button>
      } />

      <ListaBloqueos
        bloqueos={bloqueos.datos ?? []}
        onEditar={(b) => setFormulario({ id: b.id, inicial: datosDeBloqueo(b) })}
        onReactivar={reactivar}
      />

      {formulario && (
        <FormularioBloqueo
          inicial={formulario.inicial}
          editando={!!formulario.id}
          especialistas={especialistas.datos ?? []}
          especialidades={especialidades.datos ?? []}
          enviando={citas.procesando}
          onCerrar={() => setFormulario(null)}
          onGuardar={guardar}
        />
      )}
      <CitasPendientesAlert control={citas} />
    </div>
  );
}
