'use client';

import { CampoClinico } from './CampoClinico';
import { AccionGuardadoHce } from './AccionGuardadoHce';
import { useRegistroConsultaHce } from './useRegistroConsultaHce';

const inicial = { diagnosticoClinico: '', discusionGeneral: '' };
// Los diagnósticos codificados (CIE-10/DSM-5) se gestionan en el historial superior.
export default function DiscusionDiagnosticaForm({
  consultaId,
  editable,
}: {
  consultaId: string | null;
  editable: boolean;
}) {
  const { form, setForm, accion, puedeEditar, guardar } = useRegistroConsultaHce(
    consultaId, editable, 'discusion-diagnostica', inicial, 'Diagnóstico y discusión guardados');

  return (
    <div className="space-y-3">
      <CampoClinico
        etiqueta="Diagnóstico clínico · Privado: usted y administración"
        value={form.diagnosticoClinico}
        onChange={(diagnosticoClinico) => setForm({ ...form, diagnosticoClinico })}
        disabled={accion.deshabilitado}
      />
      <CampoClinico
        etiqueta="Discusión diagnóstica · Compartida con los especialistas del paciente"
        value={form.discusionGeneral}
        onChange={(discusionGeneral) => setForm({ ...form, discusionGeneral })}
        disabled={accion.deshabilitado}
      />
      <AccionGuardadoHce control={accion} editable={puedeEditar} guardar={guardar} etiqueta="diagnóstico y discusión" />
    </div>
  );
}
