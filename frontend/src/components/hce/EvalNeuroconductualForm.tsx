'use client';

import { TextoArea } from '@/components/forms/CampoConContador';
import { AccionGuardadoHce } from './AccionGuardadoHce';
import { useRegistroConsultaHce } from './useRegistroConsultaHce';

const CAMPOS: { key: string; label: string }[] = [
  { key: 'funcionMotora', label: '1. Función motora' },
  { key: 'juicioInsight', label: '2. Juicio e insight' },
  { key: 'aprendizajeMemoria', label: '3. Aprendizaje y memoria' },
  { key: 'conciencia', label: '4. Conciencia' },
  { key: 'lenguaje', label: '5. Lenguaje' },
  { key: 'visionEspacialConstruccional', label: '6. Visión espacial y visión construccional' },
  { key: 'atencionMemoriaTrabajo', label: '7. Atención y memoria de trabajo' },
  { key: 'habilidadesAritmeticas', label: '8. Habilidades aritméticas' },
  { key: 'abstraccionRazonamiento', label: '9. Abstracción y razonamiento' },
  { key: 'afectividad', label: '10. Afectividad' },
  { key: 'percepcionPensamiento', label: '11. Percepción y pensamiento' },
  { key: 'descripcionGeneral', label: '12. Descripción general' },
  { key: 'orientacion', label: '13. Orientación' },
  { key: 'funcionesCognitivasRelacion', label: '14. Funciones cognitivas y relación' },
];

const inicial = Object.fromEntries(CAMPOS.map((c) => [c.key, '']));

export default function EvalNeuroconductualForm({
  consultaId,
  editable,
}: {
  consultaId: string | null;
  editable: boolean;
}) {
  const { form, setForm, accion, puedeEditar, guardar } = useRegistroConsultaHce(
    consultaId, editable, 'eval-neuroconductual', inicial, 'Evaluación neuroconductual guardada');

  return (
    <div className="space-y-3">
      {CAMPOS.map((c) => (
        <div key={c.key}>
          <label className="block text-sm font-medium mb-1">{c.label}</label>
          <TextoArea
            value={form[c.key] || ''}
            onChange={(e) => setForm({ ...form, [c.key]: e.target.value })}
            rows={2}
            disabled={accion.deshabilitado}
            className="w-full border rounded-lg px-3 py-2 text-sm outline-hidden focus:ring-2 focus:ring-primary-500 disabled:bg-neutral-50"
          />
        </div>
      ))}
      <AccionGuardadoHce control={accion} editable={puedeEditar} guardar={guardar} etiqueta="evaluación neuroconductual" />
    </div>
  );
}
