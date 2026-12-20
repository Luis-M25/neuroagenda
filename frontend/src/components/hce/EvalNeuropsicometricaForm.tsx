'use client';

import { TextoArea } from '@/components/forms/CampoConContador';
import { AccionGuardadoHce } from './AccionGuardadoHce';
import { useRegistroConsultaHce } from './useRegistroConsultaHce';

const CAMPOS: { key: string; label: string }[] = [
  { key: 'alerta', label: '1. Alerta' },
  { key: 'funcionesMotoras', label: '2. Funciones motoras' },
  { key: 'orientacion', label: '3. Orientación' },
  { key: 'atencionConcentracion', label: '4. Atención y concentración' },
  { key: 'memoria', label: '5. Memoria' },
  { key: 'lenguaje', label: '6. Lenguaje' },
  { key: 'lectura', label: '7. Lectura' },
  { key: 'escritura', label: '8. Escritura' },
  { key: 'calculo', label: '9. Cálculo' },
  { key: 'habilidadesMotorasComplejas', label: '10. Habilidades motoras complejas' },
  { key: 'habilidadesVisoperceptuales', label: '11. Habilidades visoperceptuales' },
  { key: 'problemasAfectivos', label: '12. Problemas afectivos' },
  { key: 'otrasValoraciones', label: '13. Otras valoraciones' },
];

const inicial = Object.fromEntries(CAMPOS.map((c) => [c.key, '']));

export default function EvalNeuropsicometricaForm({
  consultaId,
  editable,
}: {
  consultaId: string | null;
  editable: boolean;
}) {
  const { form, setForm, accion, puedeEditar, guardar } = useRegistroConsultaHce(
    consultaId, editable, 'eval-neuropsicometrica', inicial, 'Evaluación neuropsicométrica guardada');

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
      <AccionGuardadoHce control={accion} editable={puedeEditar} guardar={guardar} etiqueta="evaluación neuropsicométrica" />
    </div>
  );
}
