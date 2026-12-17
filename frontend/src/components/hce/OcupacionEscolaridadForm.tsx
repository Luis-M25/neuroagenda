'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { useCarga } from '@/hooks/useCarga';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { historialOcupacionalApi } from '@/lib/api/modulos-funcionales.api';
import { EntradasOcupacionales } from './EntradasOcupacionales';
import {
  ETIQUETAS_DEFAULT,
  cargarEtiquetas,
  etiquetaOpcionFuncional,
  type EtiquetasModulos,
} from './modulos-funcionales.helpers';
import { Chips } from './fields/Chips';
import { CampoClinico } from './CampoClinico';

type ResponsableLocal = { nombre: string; contacto: string; parentesco: string };

export function OcupacionEscolaridadForm({
  pacienteId,
  especialidad,
  editable = true,
}: {
  pacienteId: string;
  especialidad?: string;
  editable?: boolean;
}) {
  const [registro, setRegistro] = useState<Awaited<ReturnType<typeof historialOcupacionalApi.consultar>> | null>(null);
  const [editando, setEditando] = useState(false);
  const [historial, setHistorial] = useState('');
  const [perfil, setPerfil] = useState('');
  const [ocupacionTexto, setOcupacionTexto] = useState('');
  const [ocupacionEtiquetas, setOcupacionEtiquetas] = useState<string[]>([]);
  const [nivelAcademico, setNivelAcademico] = useState('');
  const [escolaridadTexto, setEscolaridadTexto] = useState('');
  const [escolaridadEtiquetas, setEscolaridadEtiquetas] = useState<string[]>([]);
  const [responsables, setResponsables] = useState<ResponsableLocal[]>([]);
  const [motivo, setMotivo] = useState('');
  const [etiquetas, setEtiquetas] = useState<EtiquetasModulos>(ETIQUETAS_DEFAULT);
  const [saving, setSaving] = useState(false);

  const toggle = (valor: string, lista: string[], setter: (v: string[]) => void) => {
    setter(lista.includes(valor) ? lista.filter((v) => v !== valor) : [...lista, valor]);
  };

  function limpiarEntrada() {
    setHistorial('');
    setPerfil('');
    setOcupacionTexto('');
    setOcupacionEtiquetas([]);
    setNivelAcademico('');
    setEscolaridadTexto('');
    setEscolaridadEtiquetas([]);
    setResponsables([]);
    setMotivo('');
  }

  const { cargando: loading } = useCarga(`ocupacion:${pacienteId}|${especialidad ?? ''}`,
    () => historialOcupacionalApi.consultar(pacienteId).then(async (resultado) => ({
      resultado, etiquetas: await cargarEtiquetas(especialidad, resultado.grupo === 'NINO'),
    })), {
      alCargar: (cargado) => {
        setRegistro(cargado.resultado);
        limpiarEntrada();
        setEditando(false);
        setEtiquetas(cargado.etiquetas);
      },
      alError: (e) => { setRegistro(null); toast.error(e.message); },
    });

  const tieneContenido = [historial, perfil, ocupacionTexto, nivelAcademico, escolaridadTexto].some((valor) => valor.trim())
    || ocupacionEtiquetas.length > 0 || escolaridadEtiquetas.length > 0 || responsables.some((r) => r.nombre.trim());

  const handleGuardar = async () => {
    if (!registro || !editable || saving || !tieneContenido) return;
    setSaving(true);
    try {
      const resp = await historialOcupacionalApi.guardar(pacienteId, {
        version: registro.version,
        agregarEntrada: true,
        historialOcupacional: historial.trim(),
        perfilOcupacional: perfil.trim(),
        ocupacionTexto: ocupacionTexto.trim(),
        ocupacionEtiquetas,
        nivelAcademico,
        escolaridadTexto: escolaridadTexto.trim(),
        escolaridadEtiquetas,
        responsables: responsables
          .filter((r) => r.nombre.trim())
          .map((r) => ({
            nombre: r.nombre.trim(),
            contacto: r.contacto.trim() || undefined,
            parentesco: r.parentesco.trim() || undefined,
          })),
        motivo: motivo.trim() || undefined,
      });
      setRegistro(resp);
      setEditando(false);
      limpiarEntrada();
      toast.success('Historial ocupacional guardado');
    } catch (e: any) {
      toast.error(e.message || 'No se pudo guardar el historial ocupacional.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <p role="status" className="text-sm text-neutral-600">Cargando.</p>;
  }
  if (!registro) return <p role="alert" className="text-sm">No se pudo cargar el historial ocupacional.</p>;
  const nino = registro.grupo === 'NINO';
  // Las etiquetas que solo repiten un nivel académico no se ofrecen dos veces.
  const complementos = etiquetas.escolaridadEtiquetas.filter((e) => !etiquetas.nivelAcademico.includes(e));
  const editarResponsable = (indice: number, cambio: Partial<ResponsableLocal>) =>
    setResponsables((prev) => prev.map((r, i) => (i === indice ? { ...r, ...cambio } : r)));

  return (
    <div className="min-w-0 space-y-3">
      <EntradasOcupacionales entradas={registro.historial ?? []} />
      {editable && !editando && <Button type="button" variant="outline" size="sm" icon={<Plus size={14} />} onClick={() => setEditando(true)}>Agregar registro</Button>}
      {editable && editando && <fieldset disabled={saving} className="min-w-0 space-y-3 border-t border-neutral-200 pt-3">
        <CampoClinico etiqueta="Trayectoria" value={historial} onChange={setHistorial}
          placeholder={nino ? 'Historia escolar, juego y rutinas' : 'Trayectoria laboral, roles y rutinas'} />
        <CampoClinico etiqueta="Perfil" value={perfil} onChange={setPerfil}
          placeholder={nino ? 'Intereses, participación y apoyos' : 'Intereses, participación y prioridades'} />

        <div className="space-y-1.5">
          <CampoClinico etiqueta={nino ? 'Ocupación infantil y juego' : 'Ocupación actual o anterior'} value={ocupacionTexto} onChange={setOcupacionTexto} />
          <Chips
            opciones={etiquetas.ocupacionEtiquetas}
            seleccionadas={ocupacionEtiquetas}
            onToggle={(v) => toggle(v, ocupacionEtiquetas, setOcupacionEtiquetas)}
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium">Escolaridad
            <select
              value={nivelAcademico}
              onChange={(e) => setNivelAcademico(e.target.value)}
              className="mt-1 block w-full rounded-lg border p-2 text-sm"
            >
              <option value="">Seleccione un nivel</option>
              {etiquetas.nivelAcademico.map((n) => <option key={n} value={n}>{etiquetaOpcionFuncional(n)}</option>)}
            </select>
          </label>
          {complementos.length > 0 && <Chips
            opciones={complementos}
            seleccionadas={escolaridadEtiquetas}
            onToggle={(v) => toggle(v, escolaridadEtiquetas, setEscolaridadEtiquetas)}
          />}
          <CampoClinico etiqueta={nino ? 'Participación en el aula' : 'Detalle de formación'} value={escolaridadTexto} onChange={setEscolaridadTexto} />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-medium">{nino ? 'Personas responsables del cuidado' : 'Personas de apoyo o cuidado'}</p>
            <Button type="button" variant="outline" size="sm" icon={<Plus size={13} />}
              onClick={() => setResponsables((prev) => [...prev, { nombre: '', contacto: '', parentesco: '' }])}>
              Agregar
            </Button>
          </div>
          {responsables.map((r, i) => (
            <div key={i} className="grid min-w-0 items-end gap-2 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
              <CampoClinico linea etiqueta="Nombre" value={r.nombre} onChange={(nombre) => editarResponsable(i, { nombre })} />
              <CampoClinico linea etiqueta="Contacto" value={r.contacto} onChange={(contacto) => editarResponsable(i, { contacto })} />
              <CampoClinico linea etiqueta="Parentesco" value={r.parentesco} onChange={(parentesco) => editarResponsable(i, { parentesco })} />
              <Button type="button" variant="ghost" size="sm" icon={<Trash2 size={13} />} aria-label="Quitar persona"
                onClick={() => setResponsables((prev) => prev.filter((_, j) => j !== i))} />
            </div>
          ))}
        </div>

        <CampoClinico linea etiqueta="Motivo del cambio (opcional)" value={motivo} onChange={setMotivo} />
        <div className="flex items-center gap-3">
          <Button type="button" onClick={handleGuardar} loading={saving} disabled={!tieneContenido}>Guardar registro</Button>
          <Button type="button" variant="outline" onClick={() => { limpiarEntrada(); setEditando(false); }}>Cancelar</Button>
        </div>
      </fieldset>}
    </div>
  );
}
