import { useId, useState } from 'react';
import { Pencil, Plus, Save, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { CampoClinico } from '@/components/hce/CampoClinico';
import { ListaExamenFisico } from '@/components/hce/ListaExamenFisico';
import { apiClient } from '@/lib/api-client';
import { REGIONES_EXAMEN, type RegionExamen } from '@/types/examen-fisico';

const VACIO: RegionExamen = { region: '', conPatologia: null, descripcion: '' };
const HALLAZGOS = [['Con patología', true], ['Sin patología', false]] as const;

export function ExamenFisico({ consultaId, regiones, editable, onGuardado }: {
  consultaId: string | null;
  regiones: RegionExamen[];
  editable: boolean;
  onGuardado: (regiones: RegionExamen[]) => void;
}) {
  const id = useId();
  const [borrador, setBorrador] = useState(VACIO);
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const disponibles = REGIONES_EXAMEN.filter((region) => !regiones.some((fila) => fila.region === region));

  const limpiar = () => { setBorrador(VACIO); setCorrigiendo(false); };

  async function guardar(nuevas: RegionExamen[], mensaje: string) {
    setGuardando(true);
    try {
      const consulta = await apiClient<{ efRegiones: RegionExamen[] }>(`/hce/consulta/${consultaId}`, {
        method: 'PATCH', body: JSON.stringify({ efRegiones: nuevas }),
      });
      onGuardado(consulta.efRegiones);
      toast.success(mensaje);
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo guardar el examen físico.');
      return false;
    } finally {
      setGuardando(false);
    }
  }

  async function confirmar() {
    const nuevas = corrigiendo
      ? regiones.map((fila) => (fila.region === borrador.region ? borrador : fila))
      : [...regiones, borrador];
    if (await guardar(nuevas, corrigiendo ? 'Región corregida' : 'Región agregada')) limpiar();
  }

  async function quitar(region: string) {
    const guardado = await guardar(regiones.filter((fila) => fila.region !== region), 'Región quitada');
    if (guardado && borrador.region === region) limpiar();
  }

  return (
    <div className="space-y-3">
      {regiones.length === 0 && <p className="text-sm text-neutral-600">Aún no hay regiones registradas.</p>}
      <ListaExamenFisico regiones={regiones} acciones={editable ? (fila) => (
        <>
          <Button type="button" variant="outline" size="sm" icon={<Pencil size={14} />} disabled={guardando}
            aria-label={`Corregir ${fila.region}`} onClick={() => { setBorrador(fila); setCorrigiendo(true); }}>Corregir</Button>
          <Button type="button" variant="outline" size="sm" icon={<Trash2 size={14} />} disabled={guardando}
            aria-label={`Quitar ${fila.region}`} onClick={() => quitar(fila.region)}>Quitar</Button>
        </>
      ) : undefined} />
      {editable && (
        <div className="space-y-3 border-t pt-3">
          <div>
            <label htmlFor={id} className="block text-sm font-medium mb-1">Región</label>
            <select id={id} value={borrador.region} disabled={guardando || corrigiendo}
              onChange={(e) => setBorrador({ ...borrador, region: e.target.value })}
              className="block w-full border rounded-lg px-3 py-2 text-sm outline-hidden focus:ring-2 focus:ring-primary-500 disabled:bg-neutral-50">
              <option value="">Seleccione una región</option>
              {(corrigiendo ? [borrador.region] : disponibles).map((region) => <option key={region}>{region}</option>)}
            </select>
          </div>
          <fieldset disabled={guardando} className="flex flex-wrap gap-x-5 gap-y-2">
            <legend className="text-sm font-medium mb-1">Hallazgo</legend>
            {HALLAZGOS.map(([etiqueta, valor]) => (
              <label key={etiqueta} className="flex items-center gap-2 text-sm">
                <input type="radio" name={`${id}-hallazgo`} checked={borrador.conPatologia === valor}
                  onChange={() => setBorrador({ ...borrador, conPatologia: valor })} />
                {etiqueta}
              </label>
            ))}
          </fieldset>
          <CampoClinico etiqueta="Descripción" value={borrador.descripcion} disabled={guardando}
            onChange={(descripcion) => setBorrador({ ...borrador, descripcion })} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" loading={guardando} disabled={!borrador.region || borrador.conPatologia === null}
              icon={corrigiendo ? <Save size={14} /> : <Plus size={14} />} onClick={confirmar}>
              {corrigiendo ? 'Guardar corrección' : 'Agregar región'}
            </Button>
            {corrigiendo && <Button type="button" variant="outline" disabled={guardando} onClick={limpiar}>Cancelar</Button>}
          </div>
        </div>
      )}
    </div>
  );
}
