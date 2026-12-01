import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FieldArea } from './CamposAtencion';

const areas = [
  ['General', 'efEstadoGeneral', 'efObsGeneral'],
  ['Cardiovascular', 'efCardiovascular', 'efObsCardio'],
  ['Respiratorio', 'efRespiratorio', 'efObsResp'],
  ['Abdomen', 'efAbdomen', 'efObsAbdomen'],
  ['Neurológico', 'efNeurologico', 'efObsNeuro'],
  ['Extremidades', 'efExtremidades', 'efObsExtrem'],
  ['Piel', 'efPiel', 'efObsPiel'],
  ['Cabeza/Cuello', 'efCabezaCuello', 'efObsCabeza'],
] as const;

export function ExamenFisico({ datos, seleccionadas, editable, onAgregar, onChange }: {
  datos: Record<string, string>;
  seleccionadas: string[];
  editable: boolean;
  onAgregar: (area: string) => void;
  onChange: (campo: string, valor: string) => void;
}) {
  const [elegida, setElegida] = useState('');
  const visibles = areas.filter(([area, estado, nota]) =>
    area === 'General' || seleccionadas.includes(area) ||
    (datos[estado] && datos[estado] !== 'NO_EVALUADO') || datos[nota]?.trim());
  const disponibles = areas.filter((area) => !visibles.includes(area));

  return (
    <div className="space-y-4">
      <div className="grid gap-3 md:grid-cols-2">
        {visibles.map(([area, estado, nota]) => (
          <div key={area} className="hce-grupo space-y-2">
            <label className="hce-etiqueta">{area}
              <select value={datos[estado] || 'NO_EVALUADO'} disabled={!editable} onChange={(e) => onChange(estado, e.target.value)}>
                <option value="NO_EVALUADO">No evaluado</option>
                <option value="NORMAL">Normal</option>
                <option value="ALTERADO">Alterado</option>
              </select>
            </label>
            <FieldArea label={`Observación: ${area}`} value={datos[nota] || ''} disabled={!editable} onChange={(valor) => onChange(nota, valor)} />
          </div>
        ))}
      </div>
      {editable && disponibles.length > 0 && <div className="flex flex-wrap items-end gap-2">
          <label className="hce-etiqueta">Área del examen
            <select value={elegida} onChange={(e) => setElegida(e.target.value)}>
              <option value="">Seleccionar área</option>
              {disponibles.map(([area]) => <option key={area}>{area}</option>)}
            </select>
          </label>
          <Button type="button" variant="outline" disabled={!elegida} icon={<Plus size={16} />}
            onClick={() => { onAgregar(elegida); setElegida(''); }}>Agregar área</Button>
      </div>}
    </div>
  );
}
