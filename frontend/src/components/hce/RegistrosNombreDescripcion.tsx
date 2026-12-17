'use client';

import { useRef, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { Button } from '@/components/ui/button';
import { CampoClinico } from './CampoClinico';

export interface FilaRegistro {
  id?: string;
  titulo: string;
  detalle?: string;
  /** Lo que abre el ojo de administración. */
  datos: object;
}

export interface DatosNombreDescripcion { nombre: string; descripcion: string }

/** Se agrega con nombre y descripción; la lista queda debajo. */
export function RegistrosNombreDescripcion({ singular, etiquetaNombre, entidad, filas, vacio, editable, onAgregar, onEliminar }: {
  /** En minúsculas: «alergia», «hábito», «indicación». */
  singular: string;
  etiquetaNombre: string;
  entidad: string;
  filas: FilaRegistro[];
  vacio?: string;
  editable: boolean;
  onAgregar: (datos: DatosNombreDescripcion) => Promise<void>;
  onEliminar?: (id: string) => Promise<void>;
}) {
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [guardando, setGuardando] = useState(false);
  const enCurso = useRef(false);

  async function ejecutar(accion: () => Promise<void>, fallo: string) {
    if (enCurso.current) return;
    enCurso.current = true;
    setGuardando(true);
    try {
      await accion();
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : fallo);
    } finally {
      enCurso.current = false;
      setGuardando(false);
    }
  }

  function agregar(evento: FormEvent) {
    evento.preventDefault();
    if (!editable || !nombre.trim()) return;
    void ejecutar(async () => {
      await onAgregar({ nombre: nombre.trim(), descripcion: descripcion.trim() });
      setNombre('');
      setDescripcion('');
    }, `No se pudo guardar: ${singular}.`);
  }

  return (
    <div className="space-y-3">
      {editable && (
        <form onSubmit={agregar} className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto]">
          <CampoClinico etiqueta={etiquetaNombre} value={nombre} onChange={setNombre} disabled={guardando} linea />
          <CampoClinico etiqueta="Descripción" value={descripcion} onChange={setDescripcion} disabled={guardando} linea />
          <Button type="submit" icon={<Plus size={14} aria-hidden="true" />} loading={guardando} disabled={!nombre.trim()}>
            Agregar {singular}
          </Button>
        </form>
      )}
      {filas.length === 0 ? (vacio && <p className="text-sm text-neutral-600">{vacio}</p>) : (
        <ul className="space-y-2">
          {filas.map((fila, indice) => (
            <li key={fila.id ?? indice} className="flex items-start gap-2 rounded-lg border bg-neutral-50 px-3 py-2 text-sm">
              <div className="min-w-0 flex-1 wrap-break-word">
                <p className="font-medium text-neutral-900">{fila.titulo}</p>
                {fila.detalle && <p className="whitespace-pre-wrap text-neutral-700">{fila.detalle}</p>}
              </div>
              <BotonRegistro entidad={entidad} id={fila.id} titulo={`${singular} ${fila.titulo}`} datos={fila.datos} />
              {editable && onEliminar && fila.id && (
                <button type="button" aria-label={`Eliminar ${singular} ${fila.titulo}`} disabled={guardando}
                  onClick={() => void ejecutar(() => onEliminar(fila.id!), `No se pudo eliminar: ${singular}.`)}
                  className="rounded-md p-1.5 hover:bg-danger-50 disabled:opacity-50">
                  <Trash2 size={14} className="text-danger-600" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
