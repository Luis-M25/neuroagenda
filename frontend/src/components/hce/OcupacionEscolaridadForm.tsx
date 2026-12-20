'use client';

import { useId, useState } from 'react';
import { BookOpen, PencilLine, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useCarga } from '@/hooks/useCarga';
import { historialOcupacionalApi } from '@/lib/api/modulos-funcionales.api';
import { CampoClinico } from './CampoClinico';
import { EntradasOcupacionales } from './EntradasOcupacionales';
import { etiquetaOpcionFuncional, NIVELES_ACADEMICOS } from './modulos-funcionales.helpers';
import { SeccionHce } from './SeccionHce';

type Responsable = { nombre: string; contacto: string; parentesco: string };

const VACIO = {
  historial: '', perfil: '', ocupacion: '', nivel: '', escolaridad: '', motivo: '',
  responsables: [] as Responsable[],
};

/** Historial ocupacional en dos partes, como los antecedentes: lo publicado y lo que se escribe. */
export function OcupacionEscolaridadForm({ pacienteId, titulo, editable = true, orden, hidden, defaultCollapsed }: {
  pacienteId: string;
  titulo: string;
  editable?: boolean;
  orden?: number;
  hidden?: boolean;
  defaultCollapsed?: boolean;
}) {
  const [registro, setRegistro] = useState<Awaited<ReturnType<typeof historialOcupacionalApi.consultar>> | null>(null);
  const [form, setForm] = useState(VACIO);
  const [guardando, setGuardando] = useState(false);
  const nivelId = useId();
  const { cargando } = useCarga(hidden ? null : `ocupacion:${pacienteId}`,
    () => historialOcupacionalApi.consultar(pacienteId), {
      alCargar: (cargado) => { setRegistro(cargado); setForm(VACIO); },
      alError: (e) => { setRegistro(null); toast.error(e.message); },
    });
  if (hidden) return null;

  const nino = registro?.grupo === 'NINO';
  const escribir = (campo: keyof typeof VACIO) => (valor: string) => setForm((prev) => ({ ...prev, [campo]: valor }));
  const editarResponsables = (cambiar: (previos: Responsable[]) => Responsable[]) =>
    setForm((prev) => ({ ...prev, responsables: cambiar(prev.responsables) }));
  const editarResponsable = (indice: number, cambio: Partial<Responsable>) =>
    editarResponsables((previos) => previos.map((r, i) => (i === indice ? { ...r, ...cambio } : r)));
  const tieneContenido = [form.historial, form.perfil, form.ocupacion, form.nivel, form.escolaridad].some((valor) => valor.trim())
    || form.responsables.some((r) => r.nombre.trim());

  async function guardar() {
    if (!registro || !editable || guardando || !tieneContenido) return;
    setGuardando(true);
    try {
      const respuesta = await historialOcupacionalApi.guardar(pacienteId, {
        version: registro.version,
        agregarEntrada: true,
        historialOcupacional: form.historial.trim(),
        perfilOcupacional: form.perfil.trim(),
        ocupacionTexto: form.ocupacion.trim(),
        nivelAcademico: form.nivel,
        escolaridadTexto: form.escolaridad.trim(),
        responsables: form.responsables.filter((r) => r.nombre.trim()).map((r) => ({
          nombre: r.nombre.trim(),
          contacto: r.contacto.trim() || undefined,
          parentesco: r.parentesco.trim() || undefined,
        })),
        motivo: form.motivo.trim() || undefined,
      });
      setRegistro(respuesta);
      setForm(VACIO);
      toast.success('Historial ocupacional guardado');
    } catch (error) {
      toast.error(error instanceof Error && error.message ? error.message : 'No se pudo guardar el historial ocupacional.');
    } finally {
      setGuardando(false);
    }
  }

  const estado = cargando
    ? <p role="status" className="text-sm text-neutral-600">Cargando…</p>
    : !registro && <p role="alert" className="text-sm">No se pudo cargar el historial ocupacional.</p>;

  return (
    <>
      <SeccionHce titulo={`${titulo} — Visualización`} orden={orden} defaultCollapsed={defaultCollapsed}
        encabezado="lectura" icono={<BookOpen size={20} />} descripcion="Historial publicado · solo lectura">
        {estado || <EntradasOcupacionales entradas={registro?.historial ?? []} />}
      </SeccionHce>
      {editable && (
        <SeccionHce titulo={`${titulo} — Escritura`} orden={orden} defaultCollapsed={defaultCollapsed}
          encabezado="escritura" icono={<PencilLine size={20} />} descripcion="Nuevo registro">
          {estado || (
            <fieldset disabled={guardando} className="min-w-0 space-y-3">
              <CampoClinico etiqueta="1. Historial ocupacional" value={form.historial} onChange={escribir('historial')}
                placeholder={nino ? 'Historia escolar, juego y rutinas' : 'Trayectoria laboral, roles y rutinas'} />
              <CampoClinico etiqueta="2. Perfil ocupacional" value={form.perfil} onChange={escribir('perfil')}
                placeholder={nino ? 'Intereses, participación y apoyos' : 'Intereses, participación y prioridades'} />
              <CampoClinico etiqueta={nino ? '3. Ocupación infantil y juego' : '3. Ocupación actual o anterior'}
                value={form.ocupacion} onChange={escribir('ocupacion')} />
              <div>
                <label htmlFor={nivelId} className="block text-sm font-medium mb-1">4. Nivel académico</label>
                <select id={nivelId} value={form.nivel} onChange={(e) => escribir('nivel')(e.target.value)} className="block w-full text-sm">
                  <option value="">Seleccione un nivel</option>
                  {NIVELES_ACADEMICOS.map((n) => <option key={n} value={n}>{etiquetaOpcionFuncional(n)}</option>)}
                </select>
              </div>
              <CampoClinico etiqueta={nino ? '5. Escolaridad y participación en el aula' : '5. Escolaridad y formación'}
                value={form.escolaridad} onChange={escribir('escolaridad')} />
              <div className="space-y-2">
                <p className="text-sm font-medium">{nino ? '6. Personas responsables del cuidado' : '6. Personas de apoyo o cuidado'}</p>
                {form.responsables.map((r, i) => (
                  <div key={i} className="grid min-w-0 items-end gap-2 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
                    <CampoClinico linea etiqueta="Nombre" value={r.nombre} onChange={(nombre) => editarResponsable(i, { nombre })} />
                    <CampoClinico linea etiqueta="Contacto" value={r.contacto} onChange={(contacto) => editarResponsable(i, { contacto })} />
                    <CampoClinico linea etiqueta="Parentesco" value={r.parentesco} onChange={(parentesco) => editarResponsable(i, { parentesco })} />
                    <Button type="button" variant="ghost" size="sm" icon={<Trash2 size={13} />} aria-label="Quitar persona"
                      onClick={() => editarResponsables((previos) => previos.filter((_, j) => j !== i))} />
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" icon={<Plus size={13} />}
                  onClick={() => editarResponsables((previos) => [...previos, { nombre: '', contacto: '', parentesco: '' }])}>
                  Agregar persona
                </Button>
              </div>
              <CampoClinico linea etiqueta="Motivo del cambio (opcional)" value={form.motivo} onChange={escribir('motivo')} />
              <Button type="button" onClick={guardar} loading={guardando} disabled={!tieneContenido}>Guardar registro</Button>
            </fieldset>
          )}
        </SeccionHce>
      )}
    </>
  );
}
