'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import { Download, FileText, FlaskConical, Paperclip, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { apiClient, authenticatedFetch } from '@/lib/api/client';

export type ExamenConsulta = {
  id: string;
  nombre: string;
  resultado?: string | null;
  fecha?: string;
  tipo?: string;
  tipoDocumento?: string | null;
  storageKey?: string | null;
  archivoUrl?: string | null;
  mimeType?: string | null;
  adjunto?: boolean;
};

const campo = 'mt-1 block w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm font-normal text-neutral-900 focus-visible:outline-primary-600';
const maxPdf = 950 * 1024;
const fechaEc = new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeZone: 'America/Guayaquil' });

export function ExamenesConsulta({ consultaId, examenes, editable, ocupado, onGuardar }: {
  consultaId: string | null;
  examenes: ExamenConsulta[];
  editable: boolean;
  ocupado: boolean;
  onGuardar: (examen: ExamenConsulta) => void;
}) {
  const [nombre, setNombre] = useState('');
  const [resultado, setResultado] = useState('');
  const [archivo, setArchivo] = useState<File>();
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [descargando, setDescargando] = useState<string>();
  const id = useId();
  const inputArchivo = useRef<HTMLInputElement>(null);
  const solicitud = useRef<string | undefined>(undefined);
  const enCurso = useRef(false);
  const url = `/hce/consulta/${consultaId}/examenes`;

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (!consultaId || !editable || ocupado || enCurso.current || error) return;
    if (!nombre.trim() || !resultado.trim()) return;
    enCurso.current = true;
    setGuardando(true);
    try {
      solicitud.current ??= crypto.randomUUID();
      const datos = new FormData();
      datos.set('id', solicitud.current);
      datos.set('nombre', nombre.trim());
      datos.set('resultado', resultado.trim());
      if (archivo) datos.set('archivo', archivo);
      const examen = await apiClient<ExamenConsulta>(`${url}/resultado`, { method: 'POST', body: datos });
      onGuardar(examen);
      setNombre('');
      setResultado('');
      setArchivo(undefined);
      solicitud.current = undefined;
      if (inputArchivo.current) inputArchivo.current.value = '';
      toast.success('Examen guardado');
    } catch (fallo) {
      toast.error(fallo instanceof Error ? fallo.message : 'No se pudo guardar el examen.');
    } finally {
      enCurso.current = false;
      setGuardando(false);
    }
  }

  async function descargar(id: string, esPdf: boolean, extension: string) {
    setDescargando(id);
    try {
      const ruta = esPdf ? 'resultado.pdf' : 'archivo';
      const respuesta = await authenticatedFetch(`${url}/${encodeURIComponent(id)}/${ruta}`, { cache: 'no-store' });
      if (!respuesta.ok) {
        const error = await respuesta.json().catch(() => null);
        throw new Error(typeof error?.message === 'string' ? error.message : 'No se pudo descargar el archivo del resultado.');
      }
      const objeto = URL.createObjectURL(await respuesta.blob());
      const enlace = document.createElement('a');
      enlace.href = objeto;
      enlace.download = `resultado-examen${esPdf ? '.pdf' : extension}`;
      enlace.click();
      window.setTimeout(() => URL.revokeObjectURL(objeto), 1_000);
    } catch (fallo) {
      toast.error(fallo instanceof Error ? fallo.message : 'No se pudo descargar el archivo del resultado.');
    } finally {
      setDescargando(undefined);
    }
  }

  return (
    <div className={`grid items-start gap-4 ${editable ? 'lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]' : ''}`}>
      <section aria-labelledby={`${id}-registrados`} className="min-w-0 space-y-2">
        <div className="flex items-center gap-2">
          <FlaskConical size={17} className="text-primary-800" aria-hidden="true" />
          <h3 id={`${id}-registrados`} className="text-sm font-semibold">Exámenes registrados</h3>
          <span className="rounded-full bg-primary-50 px-2 py-0.5 text-xs font-semibold tabular-nums text-primary-900" aria-live="polite">
            {examenes.length}<span className="sr-only"> exámenes</span>
          </span>
        </div>
        {examenes.length === 0 ? (
          <div className="rounded-lg border border-dashed border-neutral-200 bg-neutral-50 p-4 text-sm text-neutral-700">
            <p className="font-medium">Esta consulta aún no tiene exámenes registrados.</p>
            {editable && <p className="mt-1 text-neutral-600">Use el formulario para registrar el primero.</p>}
          </div>
        ) : (
          <ul className="space-y-2">
            {examenes.map((examen) => {
              const clave = examen.storageKey ?? examen.archivoUrl ?? '';
              const extension = clave.match(/\.[a-z0-9]{2,5}$/i)?.[0]?.toLowerCase() ?? '';
              const esPdf = examen.adjunto || examen.mimeType === 'application/pdf' || extension === '.pdf';
              const tieneAdjunto = consultaId && (examen.adjunto || /^(resultados-examenes\/|\/uploads\/examenes\/)/.test(clave));
              const etiquetaDescarga = esPdf ? 'Descargar PDF' : 'Descargar archivo';
              const fecha = examen.fecha ? new Date(examen.fecha) : null;
              const tipo = examen.tipoDocumento || (examen.tipo === 'LAB' ? 'Laboratorio' : examen.tipo);
              return (
                <li key={examen.id} className="min-w-0 wrap-break-word rounded-lg border border-neutral-200 border-l-[3px] border-l-primary-500 bg-white p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-sm font-semibold text-neutral-900">{examen.nombre}</h4>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-neutral-600">
                        {tipo && <span>{tipo}</span>}
                        {fecha && Number.isFinite(fecha.getTime()) && <time dateTime={fecha.toISOString()}>{fechaEc.format(fecha)}</time>}
                      </div>
                    </div>
                    {tieneAdjunto && (
                      <Button type="button" variant="outline" size="sm" icon={<Download size={14} aria-hidden="true" />}
                        aria-label={`${etiquetaDescarga}: ${examen.nombre}`} disabled={!!descargando} loading={descargando === examen.id}
                        onClick={() => void descargar(examen.id, !!esPdf, extension)}>{etiquetaDescarga}</Button>
                    )}
                    <BotonRegistro entidad="ExamenComplementario" id={examen.id} titulo={`examen ${examen.nombre}`} datos={examen} />
                  </div>
                  <div className="mt-2 rounded-md bg-neutral-50 px-3 py-2">
                    <p className="text-xs font-semibold text-neutral-700">Resultados</p>
                    <p className="mt-0.5 whitespace-pre-wrap text-sm leading-relaxed text-neutral-800">{examen.resultado || 'Sin resultados registrados'}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {editable && (
        <form onSubmit={guardar} aria-labelledby={`${id}-nuevo`} className="min-w-0 rounded-lg border border-primary-100 bg-primary-50/40 p-3 sm:p-4">
          <div className="mb-3 flex items-center gap-2 text-primary-900">
            <Plus size={17} aria-hidden="true" />
            <h3 id={`${id}-nuevo`} className="text-sm font-semibold">Registrar examen</h3>
          </div>
          <fieldset disabled={ocupado || guardando || !consultaId} className="min-w-0 space-y-3">
            <legend className="sr-only">Datos del examen</legend>
            <div>
              <label htmlFor={`${id}-nombre`} className="text-sm font-medium">Nombre del examen <span className="text-xs text-neutral-600">· Obligatorio</span></label>
              <input id={`${id}-nombre`} required value={nombre} maxLength={500} placeholder="Ej.: Hemograma"
                className={campo} onChange={(e) => setNombre(e.target.value)} />
            </div>
            <div>
              <label htmlFor={`${id}-resultado`} className="text-sm font-medium">Resultados <span className="text-xs text-neutral-600">· Obligatorio</span></label>
              <textarea id={`${id}-resultado`} required value={resultado} maxLength={10_000} className={`${campo} min-h-24`}
                rows={3} placeholder="Escriba los hallazgos del examen" onChange={(e) => setResultado(e.target.value)} />
            </div>
            <div className="rounded-lg border border-dashed border-neutral-300 bg-white px-3 py-2">
              <label htmlFor={`${id}-archivo`} className="flex items-center gap-1.5 text-sm font-medium">
                <Paperclip size={15} className="text-primary-800" aria-hidden="true" /> PDF del resultado
                <span className="text-xs text-neutral-600">· Opcional</span>
              </label>
              <p id={`${id}-ayuda`} className="mt-0.5 text-xs text-neutral-600">Solo PDF, hasta 950 KB.</p>
              <input id={`${id}-archivo`} ref={inputArchivo} type="file" accept=".pdf,application/pdf"
                className="mt-2 block w-full min-w-0 rounded text-xs text-neutral-700 file:mr-2 file:rounded-md file:border-0 file:bg-primary-50 file:px-2 file:py-1.5 file:font-semibold file:text-primary-900 focus-visible:outline-primary-600"
                aria-invalid={!!error} aria-describedby={error ? `${id}-ayuda ${id}-error` : `${id}-ayuda`}
                onChange={(e) => {
                  const elegido = e.target.files?.[0];
                  setArchivo(elegido);
                  setError(elegido && (!/\.pdf$/i.test(elegido.name) || elegido.size > maxPdf) ? 'Seleccione un PDF de hasta 950 KB.' : '');
                }} />
              {archivo && <Button type="button" size="sm" variant="ghost" className="mt-1" onClick={() => {
                setArchivo(undefined);
                setError('');
                if (inputArchivo.current) {
                  inputArchivo.current.value = '';
                  inputArchivo.current.focus();
                }
              }}>Quitar PDF</Button>}
              {error && <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-danger-600">{error}</p>}
            </div>
            <Button type="submit" size="sm" className="w-full bg-primary-800 hover:bg-primary-900 sm:w-auto"
              icon={<FileText size={15} aria-hidden="true" />} loading={guardando} disabled={!!error || !nombre.trim() || !resultado.trim()}>
              {guardando ? 'Guardando examen…' : 'Guardar examen'}
            </Button>
          </fieldset>
        </form>
      )}
    </div>
  );
}
