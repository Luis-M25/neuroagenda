'use client';

import { TextoArea } from '@/components/forms/CampoConContador';
import { AccionGuardadoHce } from './AccionGuardadoHce';
import { useRegistroConsultaHce } from './useRegistroConsultaHce';

const inicial = { diagnosticoClinico: '', discusionGeneral: '' };
// Módulo 8 (opción B): diagnóstico clínico libre + discusión general.
// Los diagnósticos codificados (CIE-10/DSM-5) se gestionan en el historial superior.
export default function DiscusionDiagnosticaForm({
  consultaId,
  editable,
  onSaved,
}: {
  consultaId: string | null;
  editable: boolean;
  onSaved?: (d: { diagnosticoClinico?: string; discusionGeneral?: string }) => void;
}) {
  const { form, setForm, accion, puedeEditar, guardar } = useRegistroConsultaHce(
    consultaId, editable, 'discusion-diagnostica', inicial, 'Diagnóstico y discusión guardados', onSaved);

  return (
    <div className="space-y-3">
      <div>
        <label className="block text-sm font-medium mb-1">Diagnóstico</label>
        <TextoArea
          value={form.diagnosticoClinico}
          onChange={(e) => setForm({ ...form, diagnosticoClinico: e.target.value })}
          rows={2}
          disabled={accion.deshabilitado}
          placeholder="Diagnóstico clínico del paciente..."
          className="w-full border rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-gray-50"
        />
      </div>
      <div>
        <label className="block text-sm font-medium mb-1">Detalles</label>
        <TextoArea
          value={form.discusionGeneral}
          onChange={(e) => setForm({ ...form, discusionGeneral: e.target.value })}
          rows={4}
          disabled={accion.deshabilitado}
          placeholder="Explicación detallada del diagnóstico..."
          className="w-full border rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-gray-50"
        />
      </div>
      <AccionGuardadoHce control={accion} editable={puedeEditar} guardar={guardar} etiqueta="diagnóstico y discusión" />
    </div>
  );
}
