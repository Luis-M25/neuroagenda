'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import { Download, Trash2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { Button } from '@/components/ui/button';
import { apiClient, authenticatedFetch } from '@/lib/api/client';
import type { ConsentimientoHCE } from '@/lib/api/hce.api';
import { CampoClinico } from './CampoClinico';
import { etiquetaRegistro, soloElegidos } from './registros-clinicos';

const MAXIMO = 10 * 1024 * 1024;
const extensiones: Record<string, string> = { 'application/pdf': '.pdf', 'image/png': '.png', 'image/jpeg': '.jpg' };
const errorArchivo = (archivo?: File) => (archivo && (!/\.(pdf|png|jpe?g)$/i.test(archivo.name) || archivo.size > MAXIMO)
  ? 'Seleccione un PDF, JPG o PNG de hasta 10 MB.' : '');

export function ConsentimientosPanel({ consultaId, consentimientos, editable, onChange }: {
  consultaId: string | null;
  consentimientos: ConsentimientoHCE[];
  editable: boolean;
  onChange: (actualizar: (previos: ConsentimientoHCE[]) => ConsentimientoHCE[]) => void;
}) {
  const [titulo, setTitulo] = useState('');
  const [archivo, setArchivo] = useState<File>();
  const [ocupado, setOcupado] = useState(false);
  const enCurso = useRef(false);
  const inputArchivo = useRef<HTMLInputElement>(null);
  const archivoId = useId();
  const error = errorArchivo(archivo);
  const url = `/hce/consulta/${consultaId}/consentimientos`;

  if (!consultaId) return <p className="text-sm text-neutral-600">Inicie la atención para registrar consentimientos.</p>;

  async function ejecutar(accion: () => Promise<void>, fallo: string) {
    if (enCurso.current) return;
    enCurso.current = true;
    setOcupado(true);
    try {
      await accion();
    } catch (causa) {
      toast.error(causa instanceof Error && causa.message ? causa.message : fallo);
    } finally {
      enCurso.current = false;
      setOcupado(false);
    }
  }

  function subir(evento: FormEvent) {
    evento.preventDefault();
    if (!titulo.trim() || !archivo || error) return;
    void ejecutar(async () => {
      const datos = new FormData();
      datos.set('titulo', titulo.trim());
      datos.set('archivo', archivo);
      const creado = await apiClient<ConsentimientoHCE>(url, { method: 'POST', body: datos });
      onChange((previos) => [...previos, creado]);
      setTitulo('');
      setArchivo(undefined);
      if (inputArchivo.current) inputArchivo.current.value = '';
      toast.success('Consentimiento guardado');
    }, 'No se pudo guardar el consentimiento.');
  }

  function descargar(consentimiento: ConsentimientoHCE) {
    void ejecutar(async () => {
      const respuesta = await authenticatedFetch(`${url}/${encodeURIComponent(consentimiento.id)}/archivo`, { cache: 'no-store' });
      if (!respuesta.ok) {
        const detalle = await respuesta.json().catch(() => null);
        throw new Error(typeof detalle?.message === 'string' ? detalle.message : 'No se pudo descargar el archivo.');
      }
      const objeto = URL.createObjectURL(await respuesta.blob());
      const enlace = document.createElement('a');
      enlace.href = objeto;
      enlace.download = `consentimiento${extensiones[consentimiento.mimeType ?? ''] ?? ''}`;
      enlace.click();
      window.setTimeout(() => URL.revokeObjectURL(objeto), 1_000);
    }, 'No se pudo descargar el archivo.');
  }

  function eliminar(id: string) {
    void ejecutar(async () => {
      await apiClient(`/hce/consentimiento/${id}`, { method: 'DELETE' });
      onChange((previos) => previos.filter((item) => item.id !== id));
      toast.success('Consentimiento eliminado');
    }, 'No se pudo eliminar el consentimiento.');
  }

  return (
    <div className="space-y-3">
      {editable && (
        <form onSubmit={subir} className="grid items-start gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <CampoClinico etiqueta="Nombre del consentimiento" value={titulo} onChange={setTitulo} disabled={ocupado} linea />
          <div>
            <label htmlFor={archivoId} className="block text-sm font-medium mb-1">Archivo</label>
            <input id={archivoId} ref={inputArchivo} type="file" accept=".pdf,.jpg,.jpeg,.png" disabled={ocupado}
              aria-describedby={`${archivoId}-ayuda`} aria-invalid={!!error}
              onChange={(e) => setArchivo(e.target.files?.[0])}
              className="block h-9 w-full min-w-0 border-b border-neutral-400 px-1 py-1 text-sm outline-hidden file:mr-2 file:rounded-md file:border-0 file:bg-primary-50 file:px-2 file:py-0.5 file:font-semibold file:text-primary-900 focus:ring-2 focus:ring-primary-500 disabled:bg-neutral-50" />
            <p id={`${archivoId}-ayuda`} role={error ? 'alert' : undefined} className={`mt-1 text-xs ${error ? 'text-danger-600' : 'text-neutral-600'}`}>
              {error || 'PDF, JPG o PNG, hasta 10 MB.'}
            </p>
          </div>
          <Button type="submit" className="sm:mt-6" icon={<Upload size={14} aria-hidden="true" />} loading={ocupado} disabled={!titulo.trim() || !archivo || !!error}>
            Subir consentimiento
          </Button>
        </form>
      )}
      {consentimientos.length === 0 ? <p className="text-sm text-neutral-600">Sin consentimientos registrados.</p> : (
        <ul className="space-y-2">
          {consentimientos.map((consentimiento) => {
            const elegidos = soloElegidos('consentimiento', consentimiento);
            const fecha = consentimiento.fechaFirma ?? consentimiento.createdAt;
            const detalle = [etiquetaRegistro(elegidos.tipo), elegidos.firmado && 'Firmado', fecha && new Date(fecha).toLocaleDateString('es-EC')]
              .filter(Boolean).join(' · ');
            return (
              <li key={consentimiento.id} className="flex flex-wrap items-center gap-2 rounded-lg border bg-neutral-50 px-3 py-2 text-sm">
                <div className="min-w-0 flex-1 wrap-break-word">
                  <p className="font-medium text-neutral-900">{consentimiento.titulo}</p>
                  {detalle && <p className="text-xs text-neutral-600">{detalle}</p>}
                </div>
                {(consentimiento.adjunto || consentimiento.storageKey) ? (
                  <Button type="button" variant="outline" size="sm" icon={<Download size={14} aria-hidden="true" />}
                    aria-label={`Descargar ${consentimiento.titulo}`} disabled={ocupado} onClick={() => descargar(consentimiento)}>Descargar</Button>
                ) : <span className="text-xs text-neutral-600">Sin archivo</span>}
                <BotonRegistro entidad="Consentimiento" id={consentimiento.id} titulo={`consentimiento ${consentimiento.titulo}`} datos={elegidos} />
                {editable && (
                  <button type="button" aria-label={`Eliminar consentimiento ${consentimiento.titulo}`} disabled={ocupado}
                    onClick={() => eliminar(consentimiento.id)} className="rounded-md p-1.5 hover:bg-danger-50 disabled:opacity-50">
                    <Trash2 size={14} className="text-danger-600" aria-hidden="true" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
