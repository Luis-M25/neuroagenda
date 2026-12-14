'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { hceApi } from '@/lib/api-client';
import { ApiError } from '@/lib/api/client';
import type { RecetaMedica } from '@/lib/api/hce.api';
import { toast } from 'sonner';
import { AlertTriangle, FileDown, Loader2, Plus, Trash2, X, Pill, History } from 'lucide-react';
import type { DatosMedicamento } from '@/lib/api/medicamentos-catalogo.api';
import { MedicamentoSelect, useCatalogoReceta } from './MedicamentoSelect';
import { datosParaReceta, faltantesMedicamento, FORMAS_FARMACEUTICAS, LIMITE_MEDICAMENTO, MEDICAMENTO_VACIO as ITEM_VACIO, nombreMedicamento, VIAS_ADMINISTRACION } from './medicamento-catalogo.campos';
import { TextoArea, TextoInput } from '@/components/forms/CampoConContador';
import { numeroALetras } from '@/lib/numero-a-letras';
import { cantidadConUnidad } from '@/lib/utils';
import { FirmaDigitalModal } from './FirmaDigitalModal';
interface RecetaModalProps {
  isOpen: boolean;
  consultaId: string | null;
  paciente?: any;
  alergiasClinicas?: { descripcion?: string | null; activa?: boolean }[];
  diagnosticos?: any[];
  diagnosticoDiscusion?: string;
  signosVitales?: any;
  prescripciones?: any[];
  onClose: () => void;
  onRecetaGenerada?: () => void;
  inline?: boolean;
  citaAtendida?: boolean;
}
type Item = DatosMedicamento & { catalogoId?: string; catalogoVersion?: string };

function calcEdad(fechaNacimiento?: string | null) {
  if (!fechaNacimiento) return '';
  const nacimiento = new Date(fechaNacimiento);
  if (Number.isNaN(nacimiento.getTime())) return '';
  const hoy = new Date();
  let años = hoy.getFullYear() - nacimiento.getFullYear();
  let meses = hoy.getMonth() - nacimiento.getMonth();
  if (meses < 0 || (meses === 0 && hoy.getDate() < nacimiento.getDate())) {
    años -= 1;
    meses += 12;
  }
  return `${cantidadConUnidad(Math.max(0, años), 'año', 'años')} y ${cantidadConUnidad(meses, 'mes', 'meses')}`;
}

function sexoPaciente(paciente?: any) {
  const raw = String(paciente?.genero || paciente?.sexo || '').toUpperCase();
  if (raw.startsWith('F') || raw.startsWith('MUJER') || raw.startsWith('FEMEN')) return 'Femenino';
  if (raw.startsWith('M') || raw.startsWith('HOMBRE') || raw.startsWith('MASCUL')) return 'Masculino';
  return raw || '—';
}

function formatDiagnostico(d: any) {
  const codigo = d?.codigoCIE10 || d?.codigo || '';
  const descripcion = d?.descripcion || '';
  return codigo ? `${codigo} - ${descripcion}` : descripcion;
}

function sistemaDiagnostico(d: any) {
  return d?.sistema === 'DSM5' ? 'DSM-5' : 'CIE-10';
}

function buildDiagnosticoTexto(diagnosticos: any[], discusion?: string) {
  const items = (diagnosticos || [])
    .map((d: any) => {
      const detalle = formatDiagnostico(d).trim();
      if (!detalle) return '';
      return `${sistemaDiagnostico(d)}${d?.esPrincipal ? ' (Principal)' : ''}: ${detalle}`;
    })
    .filter(Boolean);

  const textoDiscusion = (discusion || '').trim();
  if (textoDiscusion) {
    const normalizar = (value: string) =>
      value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const yaIncluido = items.some((item) => normalizar(item).includes(normalizar(textoDiscusion)));
    if (!yaIncluido) items.push(`Discusión diagnóstica: ${textoDiscusion}`);
  }

  return items.join('; ');
}

function DatoReceta({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="min-w-0 break-words text-xs">
      <dt className="inline text-neutral-600">{label}: </dt>
      <dd className="inline font-medium text-neutral-900">{value || '—'}</dd>
    </div>
  );
}

export function RecetaModal({
  isOpen,
  consultaId,
  paciente,
  alergiasClinicas,
  diagnosticos = [],
  diagnosticoDiscusion = '',
  signosVitales,
  prescripciones = [],
  onClose,
  onRecetaGenerada,
  inline = false,
  citaAtendida = false,
}: RecetaModalProps) {
  const [items, setItems] = useState<Item[]>([]);
  const [estadoEnfermedad, setEstadoEnfermedad] = useState<'AGUDO' | 'CRONICO'>('AGUDO');
  const [diagnostico, setDiagnostico] = useState('');
  const [validezDias, setValidezDias] = useState<number>(3);
  const [peso, setPeso] = useState('');
  const [talla, setTalla] = useState('');
  const [signosAlarma, setSignosAlarma] = useState('');
  const [recomendacionesNoFarmacologicas, setRecomendacionesNoFarmacologicas] = useState('');
  const [indicacionesGenerales, setIndicacionesGenerales] = useState('');
  const [mostrarFirma, setMostrarFirma] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const initialDataRef = useRef({ diagnosticos, diagnosticoDiscusion, signosVitales, prescripciones });

  useEffect(() => {
    initialDataRef.current = { diagnosticos, diagnosticoDiscusion, signosVitales, prescripciones };
  }, [diagnosticos, diagnosticoDiscusion, signosVitales, prescripciones]);

  // Historial de recetas emitidas en esta consulta
  const [recetasPrevias, setRecetasPrevias] = useState<RecetaMedica[]>([]);
  const [estadoHistorial, setEstadoHistorial] = useState<'cargando' | 'listo' | 'error'>('cargando');
  const bloqueada = citaAtendida || recetasPrevias.length > 0;
  const { catalogo, error: errorCatalogo } = useCatalogoReceta(isOpen && !bloqueada && estadoHistorial === 'listo');

  const cargarRecetasPrevias = useCallback(async () => {
    if (!consultaId) return;
    setEstadoHistorial('cargando');
    try {
      const res = await hceApi.getRecetasConsulta(consultaId);
      setRecetasPrevias(res.filter((receta) => receta.firmada));
      setEstadoHistorial('listo');
    } catch {
      setEstadoHistorial('error');
    }
  }, [consultaId]);

  useEffect(() => {
    if (!isOpen) return;

    const initial = initialDataRef.current;
    setDiagnostico(buildDiagnosticoTexto(initial.diagnosticos || [], initial.diagnosticoDiscusion));

    setPeso(initial.signosVitales?.peso ? String(initial.signosVitales.peso) : '');
    setTalla(initial.signosVitales?.talla ? String(initial.signosVitales.talla) : '');

    const base = (initial.prescripciones || []).slice(0, 6).map((p: any) => ({
      medicamento: p.medicamento || '',
      presentacion: p.formaFarmaceutica ? p.presentacion || '' : '',
      formaFarmaceutica: p.formaFarmaceutica || p.presentacion || 'Comprimidos',
      concentracion: p.concentracion || '',
      via: p.via || 'Oral',
      cantidad: p.cantidad || '',
      cantidadLetras: p.cantidadLetras || '',
      dosis: p.dosis || '',
      frecuencia: p.frecuencia || '',
      duracion: p.duracion || '',
      indicaciones: p.indicaciones || '',
    }));

    setItems(base.length > 0 ? base : [{ ...ITEM_VACIO }]);
    setEstadoEnfermedad('AGUDO');
    setValidezDias(3);
    setSignosAlarma('');
    setRecomendacionesNoFarmacologicas('');
    setIndicacionesGenerales('');
    setMostrarFirma(false);
    setRecetasPrevias([]);

    cargarRecetasPrevias();
  }, [isOpen, consultaId, cargarRecetasPrevias]);

  useEffect(() => {
    if (!isOpen) return;
    setDiagnostico(buildDiagnosticoTexto(diagnosticos, diagnosticoDiscusion));
  }, [diagnosticos, diagnosticoDiscusion, isOpen]);

  if (!isOpen) return null;

  const diagDiscusion = (diagnosticoDiscusion || '').trim();
  const tieneDiagnostico = diagnosticos.length > 0 || !!diagDiscusion;

  const historiaClinica = paciente?.numeroHistoriaClinica || '';
  const alergias = Array.from(new Set(alergiasClinicas?.filter((alergia) => alergia.activa !== false)
    .map((alergia) => alergia.descripcion?.trim()).filter(Boolean))).join(', ')
    || (typeof paciente?.alergias === 'string' ? paciente.alergias.trim() : '');
  const edadPaciente = calcEdad(paciente?.fechaNacimiento);
  const hayIncompletos = items.some((item) => faltantesMedicamento(item).length > 0);
  const avisoAgregar = items.length >= 6 ? 'Máximo 6 medicamentos por receta.' :
    hayIncompletos ? 'Complete los campos obligatorios del medicamento antes de agregar otro.' : '';

  const updateItem = (index: number, field: keyof DatosMedicamento, value: string) => {
    setItems((prev) => prev.map((it, i) => {
      if (i !== index) return it;
      if (field === 'cantidad') {
        const cantidad = value.trim();
        const valida = /^\d{1,9}(?:[.,]\d{1,6})?$/.test(cantidad) && Number(cantidad.replace(',', '.')) > 0;
        return { ...it, cantidad: value, cantidadLetras: valida ? numeroALetras(cantidad) : '' };
      }
      return { ...it, [field]: value };
    }));
  };

  const validarReceta = () => {
    if (citaAtendida) return 'La cita ya está atendida; no se pueden emitir nuevas recetas';
    if (bloqueada) return 'Ya se emitió una receta para esta cita';
    if (estadoHistorial !== 'listo') return 'No se ha podido comprobar si la cita tiene una receta';
    if (!consultaId) return 'No hay consulta HCE activa';
    if (items.length === 0 || (items.length === 1 && !items[0].medicamento.trim())) {
      return 'Agregue al menos un medicamento con su nombre';
    }
    if (items.length > 6) {
      return 'La receta permite un máximo de 6 medicamentos';
    }

    const faltantes: string[] = [];
    const diagFinal = diagnostico.trim();
    if (diagFinal.length < 3) {
      faltantes.push('diagnóstico válido (mínimo 3 caracteres, CIE-10/DSM-5 o discusión)');
    }
    faltantes.push(...items.flatMap((it, index) =>
      faltantesMedicamento(it).map((etiqueta) => `${etiqueta} (medicamento ${index + 1})`)));
    if (faltantes.length > 0) {
      const detalle = faltantes.slice(0, 4).join(', ');
       const resto = faltantes.length > 4 ? ` y ${cantidadConUnidad(faltantes.length - 4, 'campo', 'campos')} más` : '';
      return `Complete la receta: ${detalle}${resto}`;
    }

    return '';
  };

  const solicitarFirma = () => {
    const error = validarReceta();
    setFormError(error);
    if (!error) setMostrarFirma(true);
  };

  const generar = async (password: string) => {
    const error = validarReceta();
    if (error || !consultaId) throw new Error(error || 'No hay consulta HCE activa');
    setSaving(true);
    try {
      const receta = await hceApi.generarReceta(consultaId, {
        password,
        estadoEnfermedad,
         diagnostico: diagnostico.trim() || undefined,
        signosAlarma: signosAlarma.trim() || undefined,
        recomendacionesNoFarmacologicas: recomendacionesNoFarmacologicas.trim() || undefined,
        peso: peso.trim() || undefined,
        talla: talla.trim() || undefined,
        alergias: alergias.trim() || undefined,
        validezDias: Number(validezDias) || 3,
        indicaciones: indicacionesGenerales.trim() || undefined,
        items: items.map(({ catalogoId, catalogoVersion, ...datos }) =>
          catalogoId && catalogoId !== 'manual' ? { ...datos, catalogoId, catalogoVersion } : datos),
      });

      setRecetasPrevias([receta]);
      toast.success(`Receta Médica N.° ${String(receta.numeroReceta).padStart(3, '0')} emitida y firmada`);

      await hceApi.descargarRecetaPdf(receta.id).catch(() => {
        toast.error('La receta se generó, pero ocurrió un error al abrir el PDF');
      });

      if (onRecetaGenerada) onRecetaGenerada();
       setFormError('');
    } catch (error) {
      if (error instanceof ApiError && error.data.statusCode === 409) await cargarRecetasPrevias();
      throw error;
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={inline ? 'hce-panel-compacto w-full min-w-0' : 'hce-modal'}>
      <div className={`hce-receta min-w-0 w-full ${inline ? '' : 'hce-dialogo hce-textos-compactos'}`} role={inline ? undefined : 'dialog'} aria-label={inline ? undefined : 'Receta médica oficial'}>
        {!inline && <div className="hce-dialogo-cabecera">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-primary-800">
              <Pill size={21} aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold sm:text-lg">Receta médica oficial</h2>
              <p className="text-xs text-primary-900">
                Instituto de Neurociencias — Universidad Laica Eloy Alfaro de Manabí
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar receta" className="shrink-0 rounded-lg p-2 hover:bg-white">
            <X size={20} />
          </button>
        </div>}

        <div className={`space-y-2 ${inline ? '' : 'hce-dialogo-cuerpo'}`}>
          {/* Historial de recetas emitidas en esta consulta */}
          {estadoHistorial === 'error' && (
            <button type="button" onClick={cargarRecetasPrevias} className="rounded-lg border px-3 py-1.5 text-sm">No se pudieron cargar las recetas. Reintentar</button>
          )}
          <details open={bloqueada || undefined} className="border-b border-neutral-200 pb-1.5">
            <summary className="w-fit cursor-pointer rounded text-sm font-medium text-primary-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-700">
              {estadoHistorial === 'cargando' ? <Loader2 size={14} aria-hidden="true" className="mx-1 inline animate-spin" /> : <History size={14} aria-hidden="true" className="mx-1 inline" />}
              Recetas emitidas ({recetasPrevias.length})
            </summary>
            {recetasPrevias.length === 0 ? (
              <p role="status" className="mt-1 text-xs text-neutral-600">{estadoHistorial === 'listo' ? 'Aún no hay recetas emitidas en esta consulta.' : estadoHistorial === 'cargando' ? 'Cargando recetas…' : 'Historial no disponible.'}</p>
            ) : (
              <div className="mt-1 flex flex-wrap gap-1.5">
                {recetasPrevias.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => hceApi.descargarRecetaPdf(r.id).catch((err: any) => toast.error(err.message))}
                    className="inline-flex items-center gap-2 rounded-lg border border-primary-200 bg-white px-3 py-2 text-sm font-medium text-primary-900 hover:bg-primary-50"
                  >
                    <FileDown size={14} aria-hidden="true" />
                    Receta N.° {String(r.numeroReceta).padStart(3, '0')} ({new Date(r.fecha).toLocaleDateString('es-EC')})
                  </button>
                ))}
              </div>
            )}
          </details>

          {bloqueada && <p role="status" className="rounded-md bg-neutral-50 px-2.5 py-1.5 text-xs text-neutral-800">
            {recetasPrevias.length > 0 ? 'Esta cita ya tiene una receta emitida. Puedes descargarla arriba.' : 'La cita ya está atendida; no se pueden emitir recetas.'}
          </p>}

          {!bloqueada && estadoHistorial === 'listo' && (
            <>
              {/* Sección 1: Datos del Paciente y Parámetros Clínicos */}
               <div className="space-y-2">
             <dl aria-label="Datos del paciente" className="flex flex-wrap gap-x-4 gap-y-0.5">
               <DatoReceta label="Nombre completo" value={`${paciente?.nombres || ''} ${paciente?.apellidos || ''}`.trim()} />
               <DatoReceta label="Documento" value={paciente?.numeroIdentificacion} />
               <DatoReceta label="HC" value={historiaClinica} />
               <DatoReceta label="Sexo" value={sexoPaciente(paciente)} />
               <DatoReceta label="Fecha de nacimiento" value={paciente?.fechaNacimiento ? new Date(paciente.fechaNacimiento).toLocaleDateString('es-EC') : ''} />
               <DatoReceta label="Edad" value={edadPaciente} />
             </dl>

             <div className="grid grid-cols-2 items-start gap-x-2 gap-y-1.5 sm:grid-cols-[minmax(0,1.45fr)_repeat(3,minmax(0,1fr))]">
               <label className="min-w-0 space-y-0.5 text-xs font-medium text-neutral-700">
                  <span className="block">Curso de la enfermedad *</span>
                 <select value={estadoEnfermedad} onChange={(e) => setEstadoEnfermedad(e.target.value === 'CRONICO' ? 'CRONICO' : 'AGUDO')} className="w-full max-w-28">
                   <option value="AGUDO">Agudo</option>
                   <option value="CRONICO">Crónico</option>
                 </select>
               </label>

               <label className="min-w-0 space-y-0.5 text-xs font-medium text-neutral-700">
                 <span className="block">Validez (días)</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={validezDias}
                    onChange={(e) => setValidezDias(Number(e.target.value) || 3)}
                     className="w-full"
                  />
               </label>

               <label className="min-w-0 space-y-0.5 text-xs font-medium text-neutral-700">
                 <span className="block">Peso (kg)</span>
                <TextoInput
                  type="text"
                  value={peso}
                  onChange={(e) => setPeso(e.target.value)}
                   placeholder="Ej.: 68"
                   className="w-full"
                />
               </label>

               <label className="min-w-0 space-y-0.5 text-xs font-medium text-neutral-700">
                 <span className="block">Talla (cm)</span>
                <TextoInput
                  type="text"
                  value={talla}
                  onChange={(e) => setTalla(e.target.value)}
                   placeholder="Ej.: 170"
                   className="w-full"
                />
               </label>
            </div>

             {!tieneDiagnostico ? (
               <div className="flex items-start gap-2 rounded-md bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
                 <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                 <div>
                   <p className="font-semibold">Diagnóstico pendiente</p>
                   <p>No hay un diagnóstico registrado para esta receta.</p>
                 </div>
               </div>
             ) : (
               <div className="space-y-0.5 border-l-2 border-primary-200 pl-2 text-xs text-neutral-700">
                 <p className="font-semibold">Diagnóstico registrado</p>
                 <ul className="break-words">
                   {(diagnostico || `Discusión diagnóstica: ${diagDiscusion}`).split(/;\s*/).filter(Boolean).map((line, index) => (
                     <li key={`${index}-${line}`}>{line}</li>
                   ))}
                 </ul>
               </div>
             )}
             <dl className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs">
               <dt className="font-medium text-neutral-700">Alergias en la HC</dt>
               <dd className={alergias ? 'min-w-0 break-words text-neutral-900' : 'rounded-full bg-neutral-100 px-2 py-0.5 text-neutral-700'}>
                 {alergias || 'Sin registro'}
               </dd>
             </dl>
          </div>

          {/* Sección 2: Medicamentos e Indicaciones */}
          <div className="space-y-2 border-t border-neutral-200 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                 <h3 className="hce-subtitulo flex flex-wrap items-baseline gap-x-2">
                   Medicamentos <span className="text-xs font-normal tabular-nums text-neutral-600">{items.length} de 6</span>
                 </h3>
                {avisoAgregar && <p className="mt-1 text-xs text-neutral-600">{avisoAgregar}</p>}
              </div>
              <button
                type="button"
                onClick={() => setItems((prev) => prev.length < 6 && prev.every((item) => !faltantesMedicamento(item).length)
                  ? [...prev, { ...ITEM_VACIO }] : prev)}
                disabled={!!avisoAgregar || saving}
                className="flex items-center gap-2 rounded-lg border border-primary-200 bg-white px-3 py-2 text-sm font-semibold text-primary-900 hover:bg-primary-50 disabled:opacity-50"
              >
                 <Plus size={14} /> Agregar medicamento
              </button>
            </div>

            {errorCatalogo && <p role="status" className="text-sm text-neutral-600">Catálogo no disponible. Puede elegir «Otro» para continuar.</p>}
            <div className="divide-y divide-neutral-200">
              {items.map((it, index) => (
                <div key={index} className="min-w-0 space-y-2 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="hce-subtitulo">Medicamento #{index + 1}</span>
                    {items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== index))}
                        className="text-red-500 hover:text-red-700 p-1 rounded"
                        title="Eliminar medicamento"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>

                  <MedicamentoSelect items={catalogo?.items ?? []} id={it.catalogoId} nombre={it.medicamento} seleccionado={nombreMedicamento(it)}
                      onNombre={(medicamento) => setItems((prev) => prev.map((actual, i) =>
                        i === index ? { ...actual, medicamento, catalogoId: 'manual' } : actual))}
                      onElegir={(item) => setItems((prev) => prev.map((actual, i) => {
                        if (i !== index) return actual;
                        if (item === 'manual') return { ...(actual.catalogoId && actual.catalogoId !== item ? ITEM_VACIO : actual), catalogoId: item };
                        return item ? { ...datosParaReceta(item), catalogoId: item.id, catalogoVersion: item.version } : { ...ITEM_VACIO };
                       }))} />
                  {it.catalogoId && it.catalogoId !== 'manual' && (
                     <dl className="flex flex-wrap gap-x-4 gap-y-0.5">
                       <DatoReceta label="Presentación" value={[it.concentracion, it.formaFarmaceutica].filter(Boolean).join(' · ')} />
                       <DatoReceta label="Vía" value={it.via} />
                    </dl>
                  )}
                  {it.medicamento.trim() && <>
                  {(it.catalogoId === 'manual' || !it.catalogoId) && (
                   <div className="grid grid-cols-2 gap-2 min-[950px]:grid-cols-4">
                    <label className="block text-[11px] font-medium text-neutral-500">
                      Presentación
                      <TextoInput maxLength={LIMITE_MEDICAMENTO.presentacion} value={it.presentacion} onChange={(e) => updateItem(index, 'presentacion', e.target.value)}
                        className="w-full border rounded-lg px-2.5 py-1.5 text-xs bg-white" />
                    </label>

                    <div>
                      <label className="block text-[11px] font-medium text-neutral-500">
                        Forma farmacéutica *
                      </label>
                      <select
                        value={it.formaFarmaceutica}
                        onChange={(e) => updateItem(index, 'formaFarmaceutica', e.target.value)}
                        autoComplete="off"
                        className="w-full border rounded-lg px-2.5 py-1.5 text-xs bg-white"
                      >
                          {it.formaFarmaceutica && !FORMAS_FARMACEUTICAS.includes(it.formaFarmaceutica) && <option>{it.formaFarmaceutica}</option>}
                          {FORMAS_FARMACEUTICAS.map((f) => (
                          <option key={f} value={f}>{f}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-neutral-500">
                        Concentración *
                      </label>
                      <TextoInput
                        value={it.concentracion} maxLength={LIMITE_MEDICAMENTO.concentracion}
                        onChange={(e) => updateItem(index, 'concentracion', e.target.value)}
                         placeholder="Ej.: 50 mg, 500 mg o 10 mg/ml"
                        autoComplete="off"
                        className="w-full border rounded-lg px-2.5 py-1.5 text-xs bg-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-neutral-500">
                        Vía de administración *
                      </label>
                      <select
                        value={it.via}
                        onChange={(e) => updateItem(index, 'via', e.target.value)}
                        autoComplete="off"
                        className="w-full border rounded-lg px-2.5 py-1.5 text-xs bg-white"
                      >
                          {it.via && !VIAS_ADMINISTRACION.includes(it.via) && <option>{it.via}</option>}
                          {VIAS_ADMINISTRACION.map((v) => (
                          <option key={v} value={v}>{v}</option>
                        ))}
                      </select>
                    </div>

                  </div>
                  )}
                   <div className="grid grid-cols-2 gap-2 min-[950px]:grid-cols-4">
                     <div className="min-w-0 text-xs font-medium text-neutral-700">
                       <label className="block">
                         <span className="mb-0.5 block">Cantidad en números *</span>
                      <TextoInput
                        value={it.cantidad} maxLength={16} inputMode="decimal"
                        onChange={(e) => updateItem(index, 'cantidad', e.target.value)}
                          placeholder="Ej.: 30" autoComplete="off" className="w-full"
                       />
                       </label>
                       {it.cantidadLetras && <p className="break-words font-normal text-neutral-600">En letras: {it.cantidadLetras}</p>}
                     </div>
                     <label className="min-w-0 text-xs font-medium text-neutral-700">
                       <span className="mb-0.5 block">Dosis / Posología *</span>
                      <TextoInput
                        value={it.dosis} maxLength={LIMITE_MEDICAMENTO.dosis}
                        onChange={(e) => updateItem(index, 'dosis', e.target.value)}
                         placeholder="Ej.: 1 tableta o 5 ml"
                        autoComplete="off"
                        className="w-full border rounded-lg px-2.5 py-1.5 text-xs bg-white"
                      />
                     </label>
                     <label className="min-w-0 text-xs font-medium text-neutral-700">
                       <span className="mb-0.5 block">Frecuencia *</span>
                      <TextoInput
                        value={it.frecuencia} maxLength={LIMITE_MEDICAMENTO.frecuencia}
                        onChange={(e) => updateItem(index, 'frecuencia', e.target.value)}
                         placeholder="Ej.: cada 12 horas o cada 24 horas"
                        autoComplete="off"
                        className="w-full border rounded-lg px-2.5 py-1.5 text-xs bg-white"
                      />
                     </label>
                     <label className="min-w-0 text-xs font-medium text-neutral-700">
                       <span className="mb-0.5 block">Duración *</span>
                      <TextoInput
                        value={it.duracion} maxLength={LIMITE_MEDICAMENTO.duracion}
                        onChange={(e) => updateItem(index, 'duracion', e.target.value)}
                         placeholder="Ej.: 30 días o 7 días"
                        autoComplete="off"
                        className="w-full border rounded-lg px-2.5 py-1.5 text-xs bg-white"
                      />
                     </label>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-neutral-500">
                      Indicaciones específicas del medicamento
                    </label>
                    <TextoInput
                      value={it.indicaciones} maxLength={LIMITE_MEDICAMENTO.indicaciones}
                      onChange={(e) => updateItem(index, 'indicaciones', e.target.value)}
                       placeholder="Ej.: Tomar por la mañana después de desayunar"
                      className="w-full border rounded-lg px-2.5 py-1.5 text-xs bg-white"
                    />
                  </div>
                  </>}
                </div>
              ))}
            </div>
          </div>

          {/* Sección 3: Signos de Alarma y Recomendaciones */}
          <div className="grid grid-cols-1 gap-2 border-t border-neutral-200 pt-2 sm:grid-cols-2">
            <div className="min-w-0 space-y-1">
              <label htmlFor="receta-signos-alarma" className="block text-xs font-semibold text-neutral-700">
                 Signos de alarma
              </label>
              <TextoArea
                id="receta-signos-alarma"
                value={signosAlarma}
                onChange={(e) => setSignosAlarma(e.target.value)}
                rows={2}
                className="w-full border rounded-lg p-2.5 text-xs bg-white"
              />
            </div>

            <div className="min-w-0 space-y-1">
              <label htmlFor="receta-recomendaciones" className="block text-xs font-semibold text-neutral-700">
                Recomendaciones no farmacológicas
              </label>
              <TextoArea
                id="receta-recomendaciones"
                value={recomendacionesNoFarmacologicas}
                onChange={(e) => setRecomendacionesNoFarmacologicas(e.target.value)}
                rows={2}
                className="w-full border rounded-lg p-2.5 text-xs bg-white"
              />
            </div>
          </div>

            </>
          )}
        </div>

        {/* Footer */}
        {!bloqueada && estadoHistorial === 'listo' && (
          <div className={`border-t border-neutral-200 ${inline ? 'mt-2 pt-2' : 'hce-dialogo-cuerpo'}`}>
            {formError && (
              <div role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {formError}
              </div>
            )}
            <div className={`flex flex-col gap-3 ${inline ? 'sm:flex-row sm:items-end sm:justify-end' : 'sm:flex-row sm:items-end sm:justify-between'}`}>
              {!inline && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 border rounded-lg text-sm text-neutral-700 hover:bg-neutral-100 transition-colors"
                >
                  Cerrar
                </button>
              )}

                 <button
                   type="button"
                   onClick={solicitarFirma}
                  disabled={saving}
                    className="flex items-center justify-center gap-2 rounded-lg bg-primary-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-primary-900 disabled:opacity-50"
                >
                  {saving ? <Loader2 size={16} className="animate-spin" /> : <FileDown size={16} />}
                  {saving ? 'Emitiendo receta...' : 'Firmar y Emitir Receta Médica'}
                 </button>
       </div>
       {mostrarFirma && !bloqueada && (
         <FirmaDigitalModal isOpen tipo="receta" onClose={() => setMostrarFirma(false)} onFirmar={generar} />
       )}
     </div>
        )}
      </div>
    </div>
  );
}
