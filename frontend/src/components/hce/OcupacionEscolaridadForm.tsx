'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { hceApi } from '@/lib/api-client';
import { historialOcupacionalApi } from '@/lib/api/modulos-funcionales.api';
import { EntradasOcupacionales } from './EntradasOcupacionales';
import {
  ETIQUETAS_DEFAULT,
  cargarEtiquetas,
  type EtiquetasModulos,
} from './modulos-funcionales.helpers';
import { Chips } from './fields/Chips';
import { TextoArea, TextoInput } from '@/components/forms/CampoConContador';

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
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let activo = true;
    setLoading(true);
    historialOcupacionalApi.consultar(pacienteId)
      .then(async (resultado) => {
        if (!resultado) throw new Error('No se pudo cargar el historial ocupacional.');
        const ets = await cargarEtiquetas(especialidad, resultado.grupo === 'NINO');
        if (!activo) return;
        setRegistro(resultado);
        limpiarEntrada();
        setEditando(false);
        setEtiquetas(ets);
      })
      .catch((e: any) => { if (activo) { setRegistro(null); toast.error(e.message); } })
      .finally(() => { if (activo) setLoading(false); });
    return () => { activo = false; };
  }, [pacienteId, especialidad]);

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
      setRegistro(resp ?? registro);
      setEditando(false);
      limpiarEntrada();
      toast.success('Historial ocupacional guardado');
    } catch (e: any) {
      toast.error(e.message || 'No se pudo guardar el módulo');
    } finally {
      setSaving(false);
    }
  };

  const agregarAntecedente = async (categoria: 'OCUPACION' | 'ESCOLARIDAD', descripcion: string) => {
    if (!descripcion.trim()) {
      toast.error('Escriba primero el texto que desea registrar como antecedente');
      return;
    }
    try {
      await hceApi.addAntecedente(pacienteId, {
        ambito: 'PERSONAL',
        categoria,
        descripcion: descripcion.trim(),
      });
      toast.success('Registrado en el módulo Antecedentes');
    } catch (e: any) {
      toast.error(e.message || 'No se pudo registrar el antecedente');
    }
  };

  if (loading) {
    return <p role="status" className="text-sm text-neutral-600">Cargando historial ocupacional…</p>;
  }
  if (!registro) return <p role="alert" className="text-sm">No se pudo cargar el historial ocupacional.</p>;
  const nino = registro.grupo === 'NINO';

  return (
    <div className="hce-panel-compacto hce-textos-compactos min-w-0 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-primary-50 px-2 py-1 text-xs font-semibold text-primary-800">{nino ? 'Niño' : 'Adulto'}</span>
        {editable && !editando && <Button type="button" variant="outline" size="sm" icon={<Plus size={14} />} onClick={() => setEditando(true)}>Agregar registro</Button>}
      </div>
      <EntradasOcupacionales entradas={registro.historial ?? []} />
        {registro.updatedAt && <p className="text-xs text-neutral-500">Última actualización: {new Date(registro.updatedAt).toLocaleString('es-EC')}</p>}
      {editable && editando && <fieldset disabled={saving} className="min-w-0 space-y-2 border-t border-neutral-200 pt-2">
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="text-sm">Historial ocupacional
          <TextoArea value={historial} onChange={(e) => setHistorial(e.target.value)} rows={3} className="mt-1 w-full rounded-lg border p-2"
            placeholder={nino ? 'Historia escolar, juego y rutinas' : 'Trayectoria laboral, roles y rutinas'} />
        </label>
        <label className="text-sm">Perfil ocupacional
          <TextoArea value={perfil} onChange={(e) => setPerfil(e.target.value)} rows={3} className="mt-1 w-full rounded-lg border p-2"
            placeholder={nino ? 'Intereses, participación y apoyos' : 'Intereses, participación y prioridades'} />
        </label>
      </div>

      <div className="space-y-2">
        <label htmlFor={`ocupacion-${pacienteId}`} className="text-xs font-medium text-gray-600">{nino ? 'Ocupación infantil y juego' : 'Ocupación actual o anterior'}</label>
        <TextoArea
          id={`ocupacion-${pacienteId}`}
          value={ocupacionTexto}
          onChange={(e) => setOcupacionTexto(e.target.value)}
          rows={2}
          className="w-full rounded-lg border border-gray-200 p-2 text-sm focus:border-primary-500 focus:ring-primary-500"
          placeholder={nino ? 'Describa las actividades, juego u ocupación' : 'Describa la ocupación actual o anterior'}
        />
        <p className="text-xs font-medium text-gray-600">Etiquetas de ocupación</p>
        <Chips
          opciones={etiquetas.ocupacionEtiquetas}
          seleccionadas={ocupacionEtiquetas}
          onToggle={(v) => toggle(v, ocupacionEtiquetas, setOcupacionEtiquetas)}
        />
        <Button type="button" variant="outline" size="sm"
          onClick={() => agregarAntecedente('OCUPACION', ocupacionTexto || ocupacionEtiquetas.join(', '))}>
          Agregar como antecedente (ocupación)
        </Button>
      </div>

      <div className="space-y-1.5 border-t border-neutral-200 pt-2">
        <label className="text-xs font-medium text-gray-600">Nivel académico</label>
        <select
          value={nivelAcademico}
          onChange={(e) => setNivelAcademico(e.target.value)}
          className="w-full rounded-lg border border-gray-200 p-2 text-sm focus:border-primary-500 focus:ring-primary-500"
        >
          <option value="">Seleccione...</option>
          {etiquetas.nivelAcademico.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <label htmlFor={`escolaridad-${pacienteId}`} className="text-xs font-medium text-gray-600 block pt-1">{nino ? 'Escolaridad y participación en el aula' : 'Escolaridad y formación'}</label>
        <TextoArea
          id={`escolaridad-${pacienteId}`}
          value={escolaridadTexto}
          onChange={(e) => setEscolaridadTexto(e.target.value)}
          rows={2}
          className="w-full rounded-lg border border-gray-200 p-2 text-sm focus:border-primary-500 focus:ring-primary-500"
        />
        <p className="text-xs font-medium text-gray-600">Etiquetas de escolaridad</p>
        <Chips
          opciones={etiquetas.escolaridadEtiquetas}
          seleccionadas={escolaridadEtiquetas}
          onToggle={(v) => toggle(v, escolaridadEtiquetas, setEscolaridadEtiquetas)}
        />
        <Button type="button" variant="outline" size="sm"
          onClick={() => agregarAntecedente('ESCOLARIDAD', escolaridadTexto || escolaridadEtiquetas.join(', '))}>
          Agregar como antecedente (escolaridad)
        </Button>
      </div>

      <div className="space-y-1.5 border-t border-neutral-200 pt-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-medium text-gray-600">{nino ? 'Personas responsables del cuidado' : 'Personas de apoyo o cuidado'}</p>
          <Button
            variant="outline"
            size="sm"
            icon={<Plus size={13} />}
            onClick={() => setResponsables((prev) => [...prev, { nombre: '', contacto: '', parentesco: '' }])}
          >
            Agregar
          </Button>
        </div>
        {responsables.length === 0 && (
          <p className="text-xs text-gray-400">Sin responsables registrados.</p>
        )}
        {responsables.map((r, i) => (
          <div key={i} className="grid min-w-0 items-start gap-2 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
            <TextoInput
              value={r.nombre}
              onChange={(e) => setResponsables((prev) => prev.map((x, j) => j === i ? { ...x, nombre: e.target.value } : x))}
              placeholder="Nombre"
              className="rounded-lg border border-gray-200 p-2 text-sm"
            />
            <TextoInput
              value={r.contacto}
              onChange={(e) => setResponsables((prev) => prev.map((x, j) => j === i ? { ...x, contacto: e.target.value } : x))}
              placeholder="Contacto"
              className="rounded-lg border border-gray-200 p-2 text-sm"
            />
            <TextoInput
              value={r.parentesco}
              onChange={(e) => setResponsables((prev) => prev.map((x, j) => j === i ? { ...x, parentesco: e.target.value } : x))}
              placeholder="Parentesco"
              className="rounded-lg border border-gray-200 p-2 text-sm"
            />
            <Button
              variant="ghost"
              size="sm"
              icon={<Trash2 size={13} />}
              onClick={() => setResponsables((prev) => prev.filter((_, j) => j !== i))}
            />
          </div>
        ))}
      </div>

      <div className="border-t pt-4 space-y-2">
        <label className="text-xs font-medium text-gray-600">Motivo del cambio (auditoría)</label>
        <TextoInput
          value={motivo}
          onChange={(e) => setMotivo(e.target.value)}
          placeholder="Opcional"
          className="w-full rounded-lg border border-gray-200 p-2 text-sm"
        />
        <div className="flex items-center gap-3">
          <Button type="button" onClick={handleGuardar} loading={saving} disabled={!tieneContenido}>Guardar registro</Button>
          <Button type="button" variant="outline" onClick={() => { limpiarEntrada(); setEditando(false); }}>Cancelar</Button>
        </div>
      </div>
      </fieldset>}
    </div>
  );
}
