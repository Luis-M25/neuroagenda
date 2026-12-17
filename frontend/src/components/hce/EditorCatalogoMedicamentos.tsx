'use client';

import { useCallback, useId, useRef, useState, type FormEvent } from 'react';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  medicamentosCatalogoApi, type DatosCatalogoMedicamento, type MedicamentoCatalogo,
} from '@/lib/api/medicamentos-catalogo.api';
import {
  CAMPOS_CATALOGO, CATALOGO_VACIO, datosCatalogo, nombreMedicamento,
} from './medicamento-catalogo.campos';
import { TextoInput } from '@/components/forms/CampoConContador';
import { numeroALetras } from '@/lib/numero-a-letras';

interface Props {
  items: MedicamentoCatalogo[];
  puedeCambiarEstado?: boolean;
  onGuardar: (item: MedicamentoCatalogo) => void;
}

export function EditorCatalogoMedicamentos({ items, puedeCambiarEstado, onGuardar }: Props) {
  const [edicion, setEdicion] = useState<{ id?: string; datos: DatosCatalogoMedicamento } | null>(null);
  const [filtro, setFiltro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const tituloId = useId();
  const dialogoRef = useRef<HTMLDialogElement | null>(null);
  const abrirDialogo = useCallback((dialogo: HTMLDialogElement | null) => {
    dialogoRef.current = dialogo;
    if (dialogo && !dialogo.open) dialogo.showModal();
  }, []);
  function cerrarDialogo() {
    dialogoRef.current?.close();
    setEdicion(null);
  }
  const visibles = items.filter((item) =>
    nombreMedicamento(item).toLocaleLowerCase().includes(filtro.trim().toLocaleLowerCase()));

  const ejecutar = async (accion: () => Promise<MedicamentoCatalogo>) => {
    setOcupado(true);
    setError('');
    try {
      onGuardar(await accion());
      cerrarDialogo();
      toast.success('Catálogo actualizado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el catálogo');
    } finally {
      setOcupado(false);
    }
  };

  function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!edicion || ocupado) return;
    void ejecutar(() => medicamentosCatalogoApi.guardar(edicion.datos, edicion.id));
  }

  return (
    <div className="hce-formulario space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <label className="block w-full max-w-sm text-sm font-medium">
          Buscar en el catálogo
          <span className="relative mt-1 block">
            <Search aria-hidden="true" size={16} className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-neutral-500" />
            <TextoInput className="w-full rounded-lg border border-neutral-300 py-2 pl-9 pr-3" value={filtro}
              onChange={(event) => setFiltro(event.target.value)} />
          </span>
        </label>
        <Button type="button" className="h-10 sm:mt-6" disabled={ocupado} onClick={() => {
          setError('');
          setEdicion({ datos: { ...CATALOGO_VACIO } });
        }} icon={<Plus size={16} aria-hidden="true" />}>Agregar medicamento</Button>
      </div>
      {!edicion && error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
      {edicion && (
        <dialog ref={abrirDialogo} aria-labelledby={tituloId} onCancel={(event) => {
          event.preventDefault();
          if (!ocupado) cerrarDialogo();
        }} className="w-[calc(100%-2rem)] max-w-3xl rounded-2xl border border-neutral-200 p-0 shadow-xl backdrop:bg-neutral-900/60">
          <form onSubmit={guardar} className="space-y-4 p-5 sm:p-6">
            <h3 id={tituloId} className="text-lg font-semibold text-neutral-900">
              {edicion.id ? 'Editar medicamento' : 'Nuevo medicamento'}
            </h3>
            <p className="text-sm text-neutral-600">
              Registre solo los datos del medicamento. La dosis, la frecuencia y la duración se indican en cada receta.
            </p>
            <fieldset disabled={ocupado} className="grid min-w-0 items-start gap-x-4 gap-y-3 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              {CAMPOS_CATALOGO.map(({ campo, etiqueta, max, opciones, placeholder, ayuda }) => {
                const value = edicion.datos[campo];
                const onChange = (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
                  const nuevo = event.target.value;
                  setEdicion((prev) => prev && { ...prev, datos: { ...prev.datos, [campo]: nuevo } });
                };
                return (
                  <label key={campo} className="hce-etiqueta">
                    {etiqueta} *
                    {opciones ? (
                      <select required value={value} onChange={onChange}>
                        {value && !opciones.includes(value) && <option>{value}</option>}
                        {opciones.map((opcion) => <option key={opcion}>{opcion}</option>)}
                      </select>
                    ) : (
                      <TextoInput value={value} onChange={onChange}
                        required maxLength={max} placeholder={placeholder} autoComplete="off"
                        inputMode={campo === 'cantidad' ? 'decimal' : undefined}
                        pattern={campo === 'cantidad' ? '[0-9]{1,9}([.,][0-9]{1,6})?' : undefined} />
                    )}
                    {ayuda && <span className="mt-1 block text-xs font-normal text-neutral-600">{ayuda}</span>}
                  </label>
                );
              })}
              <label className="hce-etiqueta">
                Cantidad en letras
                <input className="bg-neutral-50" readOnly
                  value={numeroALetras(edicion.datos.cantidad)} />
              </label>
            </fieldset>
            {error && <p role="alert" className="text-sm text-danger-600">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2 border-t border-neutral-200 pt-4">
              <Button type="button" variant="outline" disabled={ocupado} onClick={cerrarDialogo}>Cancelar</Button>
              <Button type="submit" disabled={ocupado}>Guardar medicamento</Button>
            </div>
          </form>
        </dialog>
      )}
      <ul className="max-h-96 divide-y divide-neutral-100 overflow-auto">
        {visibles.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <span className="min-w-0 flex-[1_1_16rem] wrap-break-word font-medium text-neutral-800">{nombreMedicamento(item)}
              {item.cantidad ? ` · ${item.cantidad} (${item.cantidadLetras})` : ' · Falta registrar la cantidad'}
              {!item.activo && ' (inactivo)'}
            </span>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" disabled={ocupado} onClick={() => {
                setError('');
                setEdicion({ id: item.id, datos: datosCatalogo(item) });
              }}>Editar</Button>
              <BotonRegistro entidad="MedicamentoCatalogo" id={item.id} titulo={`medicamento ${item.medicamento}`} datos={item} />
              {puedeCambiarEstado && (
                <Button type="button" variant="outline" size="sm" disabled={ocupado}
                  onClick={() => ejecutar(() => medicamentosCatalogoApi.estado(item.id, !item.activo))}>
                  {item.activo ? 'Desactivar' : 'Reactivar'}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {!visibles.length && <p className="rounded-xl border border-dashed border-neutral-300 px-4 py-8 text-center text-sm text-neutral-600">
        {filtro.trim() ? 'No hay medicamentos que coincidan con la búsqueda.' : 'El catálogo está vacío. Agregue el primer medicamento.'}
      </p>}
    </div>
  );
}
