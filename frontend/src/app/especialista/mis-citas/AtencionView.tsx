'use client';
import { Field, FieldArea } from './CamposAtencion'; import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { HistorialEnfermedadActual, type VersionEnfermedadActual } from '@/components/hce/HistorialEnfermedadActual';
import { ConsultaSelects } from './ConsultaSelects';
import { atencionRemota, esLlamada, requierePresencial, requiereSubsecuente, tipoAtencionVisible } from './consulta-opciones';
import { ExamenFisico } from './ExamenFisico'; import type { RegionExamen } from '@/types/examen-fisico';
import { ResumenAtencion } from './ResumenAtencion';
import { AccionesInicioAtencion } from './AccionesInicioAtencion';
import { calcularImc, prepararSignosVitales } from './signos-vitales';
import { AccionGuardadoHce } from '@/components/hce/AccionGuardadoHce';
import { useGuardadoHce } from '@/components/hce/useGuardadoHce';
import TabHabitos from './tabs/TabHabitos';
import { CampoClinico } from '@/components/hce/CampoClinico';
import { AlergiasPanel } from '@/components/hce/AlergiasPanel';
import { IndicacionesPanel } from '@/components/hce/IndicacionesPanel';
import { EvolucionPanel } from '@/components/hce/EvolucionPanel';
import { VacunasPanel } from '@/components/hce/VacunasPanel';
import { ConsentimientosPanel } from '@/components/hce/ConsentimientosPanel';
import TabPedidos from './tabs/TabPedidos';
import { SeccionHce as Section } from '@/components/hce/SeccionHce';
import { AntecedentesEscritura, useAntecedentesEspecializados } from '@/components/hce/AntecedentesEscritura';
import { AntecedentesVisualizacion } from '@/components/hce/AntecedentesVisualizacion';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useCarga } from '@/hooks/useCarga';
import { apiClient, hceApi } from '@/lib/api-client';
import { avisarPdfPendiente, type EstadoPdfHce } from './avisar-pdf-pendiente';
import { toast } from 'sonner';
import { X, Plus, Trash2, Search, ChevronDown, AlertTriangle, Lock, FileDown, FileText, UserMinus, Share2, Check, MessageSquare, ClipboardPlus, FlaskConical, Pill, Save, BookOpen, PencilLine } from 'lucide-react';
import { FirmaDigitalModal } from '@/components/hce/FirmaDigitalModal';
import { ObservacionesDevolucionModal } from '@/components/hce/ObservacionesDevolucionModal';
import EvalNeuroconductualForm from '@/components/hce/EvalNeuroconductualForm';
import EvalNeuropsicometricaForm from '@/components/hce/EvalNeuropsicometricaForm';
import DiscusionDiagnosticaForm from '@/components/hce/DiscusionDiagnosticaForm';
import { ExamenesConsulta, type ExamenConsulta } from '@/components/hce/ExamenesConsulta';
import { HistorialDiscusionDiagnostica } from '@/components/hce/HistorialDiscusionDiagnostica';
import PlanTratamientoForm from '@/components/hce/PlanTratamientoForm';
import TratamientosPublicos from '@/components/hce/TratamientosPublicos';
import OptometriaInformeForm from '@/components/hce/OptometriaInformeForm';
import { RecetaModal } from '@/components/hce/RecetaModal';
import { CertificadoMedicoModal } from '@/components/hce/CertificadoMedicoModal';
import { AltaPacienteModal, DerivacionModal } from '@/components/hce/AltaDerivacionModals';
import { etiquetaEstadoCita, formatDate, todayStr } from '@/lib/utils';
import { OcupacionEscolaridadForm } from '@/components/hce/OcupacionEscolaridadForm';
import { ActividadFuncionalUnificadaForm } from '@/components/hce/ActividadFuncionalUnificadaForm';
import { TextoArea, TextoInput } from '@/components/forms/CampoConContador';
import type { HistorialDiagnostico } from '@/lib/api/hce.api';
import { filtrarDiagnosticosPrevios } from './diagnosticos-previos';
const ESPECIALIDAD_NEUROPSICOLOGIA = 'Neuropsicología';
const ESPECIALIDAD_OPTOMETRIA = 'Optometría';

function formatFechaHora(value?: string | Date | null) {
  if (!value) return '';
  const fecha = new Date(value);
  if (Number.isNaN(fecha.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(fecha.getDate())}/${pad(fecha.getMonth() + 1)}/${fecha.getFullYear()} ${pad(fecha.getHours())}:${pad(fecha.getMinutes())}`;
}

interface Props {
  cita: any;
  onClose: () => void;
}

export default function AtencionView({ cita, onClose }: Props) {
  const [estado, setEstado] = useState(cita.estado);
  const [consultaId, setConsultaId] = useState<string | null>(null);
  const antecedentesEspecializados = useAntecedentesEspecializados(consultaId);
  const [espId, setEspId] = useState<string>('');
  const [especialidad, setEspecialidad] = useState<string>('');
  const [loading, setLoading] = useState(true);
  // Módulos HCE habilitados para la especialidad (configuración del admin)
  const [modulosOn, setModulosOn] = useState<Map<string, { momento: string; label: string }> | null>(null);
  const [modulosConfiguradosSet, setModulosConfiguradosSet] = useState<Set<string> | null>(null);
  const [ordenes, setOrdenes] = useState<Map<string, number>>(new Map());
  const sectionsRef = useRef<HTMLDivElement>(null);
  const [versionModulos, setVersionModulos] = useState<'ADULTO' | 'NIÑO'>('ADULTO');
  const esNeuropsi = especialidad === ESPECIALIDAD_NEUROPSICOLOGIA;
  const esOptometria = especialidad === ESPECIALIDAD_OPTOMETRIA;

  // ── Datos del paciente (colapsado) ──
  const [paciente, setPaciente] = useState<any>(null);
  const [alergias, setAlergias] = useState<any[]>([]);
  const [enfermedadGuardada, setEnfermedadGuardada] = useState<{ heredada: boolean; historial: VersionEnfermedadActual[] }>({ heredada: false, historial: [] });

  // ── Consulta ──
  const [consultaData, setConsultaData] = useState({
    motivoConsulta: '', enfermedadActual: '', evaluacionClinica: '', tipoConsulta: '',
    condicionConsulta: '', formaConsulta: '', tipoAtencion: '',
    tratamientosPrevios: '', observaciones: '',
  });
  const { observaciones: _observaciones, ...datosConsulta } = consultaData;
  const esTeleconsulta = consultaData.tipoConsulta === 'Llamada telefónica' || consultaData.formaConsulta === 'Virtual';

  // ── Signos Vitales ──
  const [signosData, setSignosData] = useState({ presionArterial: '', frecuenciaCardiaca: '', temperatura: '', peso: '', talla: '', imc: '', dolorEVA: '', observaciones: '' });

  // ── Diagnósticos ──
  const [diagnosticos, setDiagnosticos] = useState<any[]>([]);
  // Diagnósticos de consultas anteriores: referencia clínica de solo lectura en la cita actual.
  const { datos: diagnosticosPrevios = [] } = useCarga<HistorialDiagnostico[]>(paciente?.id ? `diagnosticos-previos:${paciente.id}` : null,
    () => hceApi.getHistorialDiagnosticos(paciente.id).then((lista) => (Array.isArray(lista) ? lista : [])));
  const [cieSearch, setCieSearch] = useState('');
  const [diagSistema, setDiagSistema] = useState<'CIE10' | 'DSM5'>('CIE10');
  // ── Búsqueda de diagnósticos CIE-10 / DSM-5 mientras se escribe ──
  const busquedaCie = cieSearch.trim();
  const { datos: cieResults = [], cargando: cieLoading } = useCarga<any[]>(busquedaCie ? `${diagSistema}|${busquedaCie}` : null,
    () => apiClient<any[]>(`/hce/diagnosticos/search?q=${encodeURIComponent(busquedaCie)}&sistema=${diagSistema}`)
      .then((res) => (Array.isArray(res) ? res : []), () => []), { retraso: 250 });
  const [diagEstado, setDiagEstado] = useState<'DEFINITIVO' | 'PRESUNTIVO'>('PRESUNTIVO');
  const [diagForm, setDiagForm] = useState({ codigoCIE10: '', descripcion: '', tipo: 'PRINCIPAL', esPrincipal: false });

  // ── Receta ──
  const [prescripciones, setPrescripciones] = useState<any[]>([]);

  // ── Evolución ──
  const [evoluciones, setEvoluciones] = useState<any[]>([]);

  // ── Indicaciones ──
  const [indicaciones, setIndicaciones] = useState<any[]>([]);

  // ── Documentos ──
  const [documentos, setDocumentos] = useState<ExamenConsulta[]>([]);
  const [vacunas, setVacunas] = useState<any[]>([]);
  const [consentimientos, setConsentimientos] = useState<any[]>([]);

  // ── Examen Físico ──
  const [examen, setExamen] = useState<RegionExamen[]>([]);

  // ── Optometría ──
  const [informeOptometria, setInformeOptometria] = useState<any | null>(null);
  // Cierre del informe de optometría (secciones separadas del formulario principal)
  const [optCierre, setOptCierre] = useState({
    diagnosticoAO: '', tratamiento: '', evaluacion: '', observacion: '',
  });
  const { control, ejecutar, registrarGuardado, setGuardadas, pendiente } = useGuardadoHce();

  const [showFirma, setShowFirma] = useState(false);
  const [showCertificado, setShowCertificado] = useState(false);
  const [showAlta, setShowAlta] = useState(false);
  const [showDerivacion, setShowDerivacion] = useState(false);
  const [showObsDevolucion, setShowObsDevolucion] = useState(false);
  const [firmada, setFirmada] = useState(false);
  const editable = estado === 'EN_ATENCION' && !firmada;
  const consultaControl = control('consulta', editable);
  const finalizado = ['ATENDIDA', 'CANCELADA', 'NO_ASISTIO'].includes(estado);
  const recetaBloqueada = estado === 'ATENDIDA';

  const validarConsulta = (paraFirma = false): string | null => {
    if (requiereSubsecuente(consultaData.tipoConsulta) && consultaData.condicionConsulta !== 'Subsecuente') {
      return 'Seleccione la condición «Subsecuente» para este tipo de consulta.';
    }
    const faltantes: string[] = [];
    if (!consultaData.tipoConsulta) faltantes.push('tipo de consulta');
    if (!consultaData.condicionConsulta) faltantes.push('condición');
    if (!consultaData.formaConsulta) faltantes.push('forma');
    if (!consultaData.tipoAtencion) faltantes.push('tipo de atención');
    if (!consultaData.motivoConsulta.trim()) faltantes.push('motivo de consulta');
    if (faltantes.length > 0) {
      return `Complete los datos de la consulta: ${faltantes.join(', ')}`;
    }
    if (paraFirma && !consultaData.enfermedadActual.trim()) return 'Registre Enfermedad actual antes de firmar';
    if (esLlamada(consultaData) && consultaData.formaConsulta !== 'Virtual') {
      return 'Una llamada telefónica debe registrarse con forma Virtual';
    }
    const tipoAtencion = tipoAtencionVisible(consultaData);
    if (consultaData.formaConsulta === 'Virtual' && tipoAtencion !== atencionRemota) {
      return 'La modalidad Virtual requiere Atención remota';
    }
    if (tipoAtencion === atencionRemota && consultaData.formaConsulta !== 'Virtual') {
      return 'La Atención remota requiere modalidad Virtual';
    }
    if (requierePresencial(tipoAtencion) && consultaData.formaConsulta !== 'Presencial') {
      return 'Este tipo de atención requiere modalidad Presencial';
    }
    return null;
  };

  // ── Init ──
  const citaFecha = cita.fecha?.slice(0, 10) || '';
  const esHoy = citaFecha === todayStr();
  // Una cita ya iniciada (EN_ATENCION) puede continuarse y firmarse aunque no sea de hoy;
  // solo *iniciar* la atención exige que sea del día actual.
  const puedeGestionar = esHoy || estado === 'EN_ATENCION';
  // Una configuración vacía respeta la desactivación explícita de los módulos.
  const modulosConfigurados = modulosOn !== null;
  const modOn = (key: string) => {
    if (!modulosConfigurados) return key !== 'evaluacion' && !key.startsWith('evaluacion_especializada_');
    // Compatibilidad: "Enfermedad actual" e "Indicaciones" antes formaban parte del
    // flujo estándar. Si la especialidad no tiene una fila propia para estos módulos,
    // se mantienen visibles (las filas explícitamente deshabilitadas sí se respetan).
    if (['historial_enfermedad', 'indicaciones'].includes(key) && modulosConfiguradosSet && !modulosConfiguradosSet.has(key)) return true;
    const momento = modulosOn!.get(key)?.momento;
    if (momento === 'PRIMERA_VEZ') return consultaData.condicionConsulta === 'Primera vez';
    if (momento === 'SUBSECUENTE') return consultaData.condicionConsulta === 'Subsecuente';
    return modulosOn!.has(key);
  };
  // Neuropsicología registra el diagnóstico dentro del módulo "Discusión diagnóstica";
  // el buscador CIE-10/DSM-5 debe estar disponible también en ese flujo.
  const ord = (key: string) => ordenes.get(key) ?? 999;
  // Numeración dinámica: sigue el orden guardado en la configuración de admin.
  const numModulo = (key: string) => (ordenes.has(key) ? `${ordenes.get(key)! + 1}. ` : '');
  const tituloModulo = (key: string, label: string) => `${numModulo(key)}${label}`;
  const diagModuleOn = modOn('diagnosticos') || (esNeuropsi && modOn('diagnostico_discusion'));
  const diagnosticoOrdenKey = modOn('diagnosticos') ? 'diagnosticos' : 'diagnostico_discusion';
  const diagnosticosPreviosVisibles = filtrarDiagnosticosPrevios(diagnosticosPrevios, consultaId);
  const informeOptometriaVisible = (modulosConfigurados || esOptometria) && modOn('optometria');
  // Hidrata las secciones de cierre de optometría con lo ya guardado, sin pisar
  // lo que el doctor esté escribiendo en ese momento.
  const recibirInformeOptometria = useCallback((informe: any | null) => {
    setInformeOptometria(informe);
    if (!informe) return;
    setOptCierre((prev) => ({
      diagnosticoAO: prev.diagnosticoAO || informe.diagnosticoAO || '',
      tratamiento: prev.tratamiento || informe.tratamiento || '',
      evaluacion: prev.evaluacion || informe.evaluacion || '',
      observacion: prev.observacion || informe.observacion || '',
    }));
  }, []);

  // Carga el informe de optometría aunque el acordeón del formulario esté colapsado
  // (lo necesitan las secciones de cierre y el botón de devolución de resultados).
  useEffect(() => {
    if (!informeOptometriaVisible || !consultaId) return;
    let active = true;
    hceApi.getOptometria(consultaId)
      .then((d) => { if (active) {
        recibirInformeOptometria(d ?? null);
        setGuardadas((prev) => [...prev, ...['diagnosticoAO', 'tratamiento', 'evaluacion', 'observacion'].filter((campo) => typeof d?.[campo] === 'string' && d[campo].trim())]);
      } })
      .catch(() => { /* aún no hay informe */ });
    return () => { active = false; };
  }, [informeOptometriaVisible, consultaId, setGuardadas, recibirInformeOptometria]);

  useEffect(() => {
    let activa = true;
    (async () => {
      const eId = cita.especialistaId || cita.especialista?.id;
      setEspId(eId || '');
      const espFromCita = cita.especialista?.especialidad || '';
      if (espFromCita) {
        setEspecialidad(espFromCita);
      } else if (eId) {
        apiClient<any>(`/especialistas/${eId}`)
          .then((e) => { if (activa && e?.especialidad) setEspecialidad(e.especialidad); })
          .catch(() => {});
      }

      const p = await apiClient<any>(`/pacientes/${cita.pacienteId || cita.paciente?.id}`).catch(() => null);
      if (!activa) return;
      setPaciente(p);
      if (p) {
        const hc = await apiClient<any>(`/hce/paciente/${p.id}/historial`).catch(() => null);
        if (!activa) return;

        const alergiasRegistradas = await hceApi.getAlergias(p.id).catch(() => []);
        if (!activa) return;
        const rawAlergias = hc?.alergias;
        if (Array.isArray(alergiasRegistradas) && alergiasRegistradas.length > 0) {
          setAlergias(alergiasRegistradas);
        } else if (Array.isArray(rawAlergias)) {
          setAlergias(rawAlergias);
        } else if (typeof rawAlergias === 'string' && rawAlergias.trim()) {
          setAlergias(rawAlergias.split(',').map((s: string) => ({ descripcion: s.trim(), activa: true })));
        } else {
          setAlergias(hc?.historialAlergias || []);
        }

        const vs = await apiClient<any[]>(`/hce/paciente/${p.id}/vacunas`).catch(() => []);
        if (!activa) return;
        setVacunas(Array.isArray(vs) ? vs : []);

      }

      const byCita = await apiClient<any>(`/hce/consulta/by-cita/${cita.id}`, { cache: 'no-store' }).catch(() => null);
      if (!activa) return;
      const full = byCita?.id ? byCita : null;
      if (full) {
        setConsultaId(full.id);
        setGuardadas([
          ...(full.tipoConsulta && full.condicionConsulta && full.formaConsulta && full.tipoAtencion ? ['consulta'] : []),
          ...['enfermedadActual', 'evaluacionClinica', 'tratamientosPrevios', 'observaciones'].filter((campo) => (full[campo]?.trim() || (campo === 'enfermedadActual' && full.enfermedadActualPrevia))),
        ]);
        setFirmada(!!full.firmada);
        setEnfermedadGuardada({ heredada: !full.enfermedadActual?.trim() && !!full.enfermedadActualPrevia, historial: full.historialEnfermedadActual ?? [] });
        setConsultaData({
          motivoConsulta: full.motivoConsulta || '', enfermedadActual: full.enfermedadActual?.trim() || full.enfermedadActualPrevia || '', evaluacionClinica: full.evaluacionClinica || '',
          tipoConsulta: full.tipoConsulta || '', condicionConsulta: !full.firmada && requiereSubsecuente(full.tipoConsulta) ? 'Subsecuente' : full.condicionConsulta || '',
          formaConsulta: full.formaConsulta || '',
          tipoAtencion: full.tipoAtencion || '',
          tratamientosPrevios: full.tratamientosPrevios || '',
          observaciones: full.observaciones || '',
        });
        setDiagnosticos(full.diagnosticos || []);
        setPrescripciones(full.prescripciones || []);
        setEvoluciones(full.evoluciones || []);
        setIndicaciones(full.indicaciones || []);
        setDocumentos(full.examenes || []);
        setConsentimientos(full.consentimientos || []);
        setExamen(full.efRegiones ?? []);
        const sig = full.signosVitales?.[0];
        if (sig) setSignosData({ presionArterial: sig.presionArterial || '', frecuenciaCardiaca: String(sig.frecuenciaCardiaca ?? ''), temperatura: String(sig.temperatura ?? ''), peso: String(sig.peso ?? ''), talla: String(sig.talla ?? ''), imc: String(sig.imc ?? ''), dolorEVA: String(sig.dolorEVA ?? ''), observaciones: sig.observaciones || '' });
      }
      if (eId) {
        const mods = await hceApi.getModulos(eId).catch(() => null);
        if (!activa) return;
        if (Array.isArray(mods)) {
          const modsArr = mods as unknown as any[];
          setModulosOn(new Map(modsArr.filter((m) => m?.habilitado).map((m) => [m.modulo, { momento: m.momento ?? 'SIEMPRE', label: m.label }])));
          setModulosConfiguradosSet(new Set(modsArr.filter((m) => m?.configurado).map((m) => m.modulo)));
          const ordenMap = new Map<string, number>();
          modsArr
            .filter((m) => m?.habilitado || ['consulta', 'historial_enfermedad'].includes(m?.modulo))
            .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
            .forEach((m, i) => ordenMap.set(m.modulo, i));
          setOrdenes(ordenMap);
        }
      }
      setLoading(false);
    })();
    return () => { activa = false; };
  }, [cita, setGuardadas]);

  // Reordena físicamente las secciones según el orden guardado en admin.
  useEffect(() => {
    const contenedor = sectionsRef.current;
    if (!contenedor) return;
    const hijos = Array.from(contenedor.children) as HTMLElement[];
    hijos
      .sort((a, b) => Number(a.dataset.orden ?? 999) - Number(b.dataset.orden ?? 999))
      .forEach((hijo) => contenedor.appendChild(hijo));
  }, [ordenes, loading, modulosOn, consultaData.condicionConsulta]);

  // ── Búsqueda de diagnósticos CIE-10 / DSM-5 ──
  useEffect(() => {
    const q = cieSearch.trim();
    if (!q) {
      setCieResults([]);
      setCieLoading(false);
      return;
    }
    let cancelled = false;
    setCieLoading(true);
    const t = setTimeout(async () => {
      const res = await apiClient<any[]>(`/hce/diagnosticos/search?q=${encodeURIComponent(q)}&sistema=${diagSistema}`).catch(() => []);
      if (!cancelled) {
        setCieResults(Array.isArray(res) ? res : []);
        setCieLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [cieSearch, diagSistema]);

  const refreshAlergias = async () => {
    if (!paciente?.id) return;
    const list = await hceApi.getAlergias(paciente.id).catch(() => []);
    setAlergias(Array.isArray(list) ? list : []);
  };

  // ── Acciones ──
  const cambiarEstado = async (nuevo: string) => {
    try {
      if (nuevo === 'EN_ATENCION' && !consultaId) {
        const res = await apiClient<any>('/hce/consulta', { method: 'POST', body: JSON.stringify({ pacienteId: cita.paciente?.id || cita.pacienteId, citaId: cita.id, especialistaId: espId }) });
        const full = await apiClient<any>(`/hce/consulta/${res.id}`, { cache: 'no-store' });
        const enfermedadActual = full.enfermedadActual?.trim() || full.enfermedadActualPrevia || '';
        setConsultaData((prev) => ({ ...prev, enfermedadActual }));
        setEnfermedadGuardada({ heredada: !full.enfermedadActual?.trim() && !!full.enfermedadActualPrevia, historial: full.historialEnfermedadActual ?? [] });
        if (enfermedadActual) registrarGuardado(['enfermedadActual']);
        setConsultaId(res.id);
      }
      await apiClient(`/citas/${cita.id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado: nuevo }) });
      setEstado(nuevo);
      if (nuevo === 'ATENDIDA') onClose();
      toast.success(`Estado de la cita: ${etiquetaEstadoCita(nuevo)}`);
    } catch (e: any) { toast.error(e.message); }
  };

  const handleFirmar = async (password: string) => {
    if (!consultaId) throw new Error('Sin consulta');
    const cierre = await apiClient<EstadoPdfHce>(`/hce/consulta/${consultaId}/firmar`, {
      method: 'POST',
      body: JSON.stringify({ password }),
    });
    setFirmada(true);
    avisarPdfPendiente(consultaId, cierre);
    let citaMarcadaAtendida = false;
    try {
      await apiClient(`/citas/${cita.id}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({ estado: 'ATENDIDA' }),
      });
      setEstado('ATENDIDA');
      citaMarcadaAtendida = true;
    } catch (e: any) {
      toast.error(`La HCE se firmó, pero no se pudo marcar la cita como atendida: ${e.message}`);
    }
    toast.success(citaMarcadaAtendida
      ? 'HCE firmada. La cita quedó ATENDIDA; no se pueden emitir nuevas recetas.'
      : 'HCE firmada correctamente.');
    // Mantener la vista abierta para descargar documentos y emitir certificado, alta o derivación.
  };

  const saveConsulta = () => ejecutar('consulta', async () => {
    if (!consultaId) return;
    const errorConsulta = validarConsulta();
    if (errorConsulta) {
      toast.error(errorConsulta);
      return;
    }
    const { enfermedadActual, evaluacionClinica, tratamientosPrevios, ...datos } = datosConsulta;
    const guardada = await apiClient<typeof datos>(`/hce/consulta/${consultaId}`, { method: 'PATCH', body: JSON.stringify(datos) });
    setConsultaData((prev) => ({ ...prev, motivoConsulta: guardada.motivoConsulta }));
    registrarGuardado(['consulta']);
    toast.success('Consulta guardada');
  });
  const saveCamposConsulta = async (
    data: Partial<typeof consultaData>,
    mensaje: string,
  ) => ejecutar(Object.keys(data)[0], async () => {
    if (!consultaId) return;
    const guardada = await apiClient<typeof consultaData & { historialEnfermedadActual?: VersionEnfermedadActual[] }>(`/hce/consulta/${consultaId}`, { method: 'PATCH', body: JSON.stringify(data) });
    setConsultaData((prev) => {
      const campos = Object.keys(data) as Array<keyof typeof consultaData>;
      return { ...prev, ...Object.fromEntries(campos.map((campo) => [campo, guardada[campo] ?? ''])) };
    });
    if (data.enfermedadActual !== undefined) setEnfermedadGuardada({ heredada: false, historial: guardada.historialEnfermedadActual ?? [] });
    registrarGuardado(Object.keys(data));
    toast.success(mensaje);
  });

  const addDiagnostico = async () => {
    if (!consultaId || !diagForm.codigoCIE10) return;
    try {
      const payload: any = {
        codigo: diagForm.codigoCIE10,
        codigoCIE10: diagForm.codigoCIE10,
        descripcion: diagForm.descripcion,
        tipo: diagForm.tipo,
        sistema: diagSistema,
        estado: diagEstado,
      };
      if (diagForm.esPrincipal) payload.esPrincipal = true;
      const d = await apiClient(`/hce/consulta/${consultaId}/diagnostico`, { method: 'POST', body: JSON.stringify(payload) });
      setDiagnosticos([...diagnosticos, d]);
      setDiagForm({ codigoCIE10: '', descripcion: '', tipo: 'PRINCIPAL', esPrincipal: false });
      setCieSearch('');
    } catch (e: any) { toast.error(e.message); }
  };

  const removeDiag = async (id: string) => {
    await apiClient(`/hce/diagnostico/${id}`, { method: 'DELETE' });
    setDiagnosticos(d => d.filter(x => x.id !== id));
  };

  const confirmarDiag = async (id: string) => {
    try {
      const d = await apiClient<any>(`/hce/diagnostico/${id}/confirmar`, { method: 'PATCH' });
      setDiagnosticos((prev) => prev.map((x) => x.id === id ? { ...x, ...d } : x));
      toast.success('Diagnóstico confirmado como definitivo');
    } catch (e: any) { toast.error(e.message); }
  };

  const addSignos = () => ejecutar('signos', async () => {
    if (!consultaId || !paciente?.id || !Object.values(signosData).some((valor) => valor.trim())) return;
    await hceApi.addSignoVital(paciente.id, { ...prepararSignosVitales(signosData), consultaId });
    toast.success('Medición agregada');
  });

  // Guarda un campo del cierre del informe de optometría (sección independiente).
  const saveOptCierre = (campo: keyof typeof optCierre, label: string) => ejecutar(campo, async () => {
    if (!consultaId) return;
    await hceApi.saveOptometria(consultaId, { [campo]: optCierre[campo] });
    registrarGuardado([campo]);
    toast.success(`${label} guardado`);
  });

  // Numeración del flujo de optometría: mismas tarjetas numeradas y colapsables
  // que la HCE de Neuropsicología (solo se cuentan las secciones visibles).
  const optOrden = [
    'antecedente', 'consulta', 'historial_enfermedad', 'signos_vitales', 'examen_fisico', 'pedidos',
    'optometria', 'diagnosticos', 'tratamiento', 'evaluar', 'observacion',
    'prescripcion', 'evolucion', 'indicaciones', 'documentos',
  ];
  const optVisibles = optOrden.filter((k) => {
    if (esTeleconsulta && ['signos_vitales', 'examen_fisico'].includes(k)) return false;
    if (k === 'observacion') return modOn('observaciones');
    if (['antecedente', 'evaluar', 'documentos'].includes(k)) return true;
    if (['optometria', 'diagnosticos', 'tratamiento'].includes(k)) return modOn('optometria') && modOn(k);
    return modOn(k);
  });
  const optTitulo = (key: string, label: string) => {
    if (!esOptometria) return label;
    const i = optVisibles.indexOf(key);
    return i >= 0 ? `${i + 1}. ${label}` : label;
  };

  // Secciones compartidas: en optometría se reubican dentro del flujo solicitado
  // (Exámenes = Examen Físico + Pedidos; Diagnóstico dentro de la HC Optometría).
  const seccionDiagnosticos = (
    <Section
      orden={ord(diagnosticoOrdenKey)}
      titulo={tituloModulo(diagnosticoOrdenKey, 'Diagnóstico y discusión')}
      defaultCollapsed={esOptometria}
      hidden={!diagModuleOn}
    >
      {editable && diagModuleOn && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Diagnóstico codificado (CIE-10/DSM-5)</p>
          <div className="flex flex-wrap gap-2 items-center">
            <div className="flex rounded-lg border overflow-hidden">
              {(['CIE10', 'DSM5'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => { setDiagSistema(s); setCieSearch(''); setDiagForm({ ...diagForm, codigoCIE10: '', descripcion: '' }); }}
                  className={`px-3 py-1.5 text-xs font-medium ${diagSistema === s ? 'bg-primary-800 text-white' : 'bg-white text-neutral-600 hover:bg-neutral-50'}`}
                >
                  {s === 'CIE10' ? 'CIE-10' : 'DSM-5'}
                </button>
              ))}
            </div>
            <select value={diagEstado} onChange={(e) => setDiagEstado(e.target.value as any)} className="border rounded-lg px-2 py-1.5 text-xs">
              <option value="DEFINITIVO">Definitivo</option>
              <option value="PRESUNTIVO">Presuntivo / temporal</option>
            </select>
          </div>
          <div className="relative">
            <Search size={14} className="absolute left-2 top-1/2 -translate-y-1/2 text-neutral-400" />
             <TextoInput value={cieSearch} onChange={e => { setCieSearch(e.target.value); setDiagForm({...diagForm, codigoCIE10: '', descripcion: ''}); }} placeholder={diagSistema === 'DSM5' ? 'Buscar en el DSM-5' : 'Buscar en la CIE-10'} className="w-full border rounded-lg py-2 pl-8 pr-3 text-sm" />
          </div>
          {cieSearch.trim() && (
            <div className="border rounded-lg max-h-36 overflow-y-auto">
              {cieLoading ? (
                <div className="px-3 py-2 text-xs text-neutral-500">Buscando...</div>
              ) : cieResults.length === 0 ? (
                <div className="px-3 py-2 text-xs text-neutral-500">Sin resultados para “{cieSearch.trim()}”.</div>
              ) : (
                cieResults.map((r: any) => (
                  <button key={`${r.codigo}-${r.descripcion}`} onClick={() => { setDiagForm({...diagForm, codigoCIE10: r.codigo, descripcion: r.descripcion}); setCieSearch(''); }} className="w-full text-left px-3 py-1.5 text-xs hover:bg-neutral-50 border-b last:border-0">
                    <span className="font-mono text-info-600">{r.codigo}</span> — {r.descripcion}
                  </button>
                ))
              )}
            </div>
          )}
          {diagForm.codigoCIE10 && (
            <div className="flex flex-wrap items-center gap-2">
               <span className="text-sm font-mono bg-info-50 text-info-700 px-2 py-1 rounded">{diagSistema === 'DSM5' ? 'DSM-5' : 'CIE-10'} {diagForm.codigoCIE10}</span>
              <span className="text-sm text-neutral-600 flex-1">{diagForm.descripcion}</span>
              <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={diagForm.esPrincipal} onChange={e => setDiagForm({...diagForm, esPrincipal: e.target.checked})} /> Principal</label>
              <button onClick={addDiagnostico} className="px-3 py-1 bg-success-600 text-white text-xs rounded-lg flex items-center gap-1"><Plus size={12} /> Agregar</button>
            </div>
          )}
        </div>
      )}
      {diagModuleOn && (
        <div className="mt-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">Historial de diagnósticos</p>
          {diagnosticos.length === 0 ? (
            <p className="text-xs text-neutral-400">Aún no hay diagnósticos registrados en esta consulta.</p>
          ) : (
            <div className="relative space-y-3">
              <div className="absolute left-[5px] top-1 bottom-1 w-px bg-neutral-200" />
              {[...diagnosticos]
                .sort((a: any, b: any) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
                .map((d: any, index: number) => {
                  const cerrado = d.estado === 'DEFINITIVO';
                  const sistema = d.sistema === 'DSM5' ? 'DSM-5' : 'CIE-10';
                  const codigo = d.codigo || d.codigoCIE10 || '';
                  return (
                    <div key={d.id} className="relative pl-6">
                      <span className={`absolute left-0 top-2 h-2.5 w-2.5 rounded-full border-2 ${cerrado ? 'border-success-500 bg-success-500' : 'border-warning-400 bg-white'}`} />
                      <div className={`rounded-lg border px-3 py-2 ${cerrado ? 'bg-white' : 'border-warning-200 bg-warning-50/40'}`}>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-mono font-bold text-neutral-700">
                            Diagnóstico {String(index + 1).padStart(3, '0')}
                          </span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${cerrado ? 'bg-success-100 text-success-700' : 'bg-warning-100 text-warning-700'}`}>
                            {cerrado ? 'Definitivo · cerrado' : 'Temporal · presuntivo'}
                          </span><BotonRegistro entidad="Diagnostico" id={d.id} titulo={`diagnóstico ${codigo}`} datos={d} />
                          <span className="rounded-full bg-info-50 px-2 py-0.5 text-[10px] font-medium text-info-700">
                            {sistema}
                          </span>
                          {d.esPrincipal && (
                            <span className="rounded-full bg-info-100 px-2 py-0.5 text-[10px] font-semibold text-info-800">
                              Principal
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-neutral-800">
                          {codigo && <span className="font-mono">{codigo}</span>}
                          {codigo && d.descripcion ? ' — ' : ''}
                          {d.descripcion}
                        </p>
                        <div className="mt-1 space-y-0.5 text-[11px] text-neutral-500">
                          <p>Creado: {formatFechaHora(d.createdAt)}</p>
                          {cerrado ? (
                            d.confirmadoEn ? (
                              <p>Confirmado definitivo: {formatFechaHora(d.confirmadoEn)}</p>
                            ) : (
                              <p>Registrado como definitivo</p>
                            )
                          ) : (
                            <p>Pendiente de confirmar</p>
                          )}
                        </div>
                        {editable && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {!cerrado && (
                              <button
                                onClick={() => confirmarDiag(d.id)}
                                className="flex items-center gap-1 rounded-lg bg-success-600 px-2.5 py-1 text-xs text-white hover:bg-success-700"
                              >
                                <Check size={12} /> Marcar definitivo
                              </button>
                            )}
                            <button
                              onClick={() => removeDiag(d.id)}
                              className="flex items-center gap-1 rounded-lg border border-danger-200 px-2.5 py-1 text-xs text-danger-600 hover:bg-danger-50"
                            >
                              <Trash2 size={12} /> Eliminar
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </div>
      )}
      {diagModuleOn && diagnosticosPreviosVisibles.length > 0 && (
        <div className="mt-4 border-t pt-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
            Diagnósticos de consultas anteriores
          </p>
          <div className="space-y-1.5">
            {diagnosticosPreviosVisibles.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center gap-2 rounded-lg border bg-neutral-50 px-3 py-2 text-xs">
                <span className="rounded border bg-white px-1.5 py-0.5 text-[10px] font-semibold text-neutral-600">
                  {d.sistema === 'DSM5' ? 'DSM-5' : 'CIE-10'}
                </span>
                <span className="font-mono font-semibold text-neutral-700">{d.codigo}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${d.estado === 'PRESUNTIVO' ? 'bg-warning-100 text-warning-700' : 'bg-success-100 text-success-700'}`}>
                  {d.estado === 'PRESUNTIVO' ? 'Presuntivo' : 'Definitivo'}
                </span>
                <span className="ml-auto text-neutral-500">
                  {formatFechaHora(d.fecha)}{d.especialidad ? ` · ${d.especialidad}` : ''}
                </span><BotonRegistro entidad="Diagnostico" id={d.id} titulo={`diagnóstico previo ${d.codigo}`} datos={d} />
              </div>
            ))}
          </div>
        </div>
      )}
      {diagModuleOn && paciente?.id && <HistorialDiscusionDiagnostica key={paciente.id} pacienteId={paciente.id} consultaId={consultaId} />}
      {diagModuleOn && (
        <div className="mt-3 pt-3 border-t">
          <DiscusionDiagnosticaForm consultaId={consultaId} editable={editable} />
        </div>
      )}
      {esOptometria && (
        <div className="mt-3 pt-3 border-t space-y-2">
          <Field
            label="Diagnóstico A.O. (informe de optometría)"
             value={optCierre.diagnosticoAO}
            onChange={(v) => setOptCierre({ ...optCierre, diagnosticoAO: v })}
             disabled={control('diagnosticoAO', editable).deshabilitado}
            placeholder="Emetrope, astigmatismo…"
          />
          <AccionGuardadoHce control={control('diagnosticoAO', editable)} editable={editable} guardar={() => saveOptCierre('diagnosticoAO', 'Diagnóstico A.O.')} />
        </div>
      )}
    </Section>
  );

  const seccionAntecedentes = (
    <Section
      orden={ord('antecedentes')}
      titulo={tituloModulo('antecedentes', 'Antecedentes — Visualización')}
      encabezado="lectura" icono={<BookOpen size={20} />} descripcion="Historial publicado · solo lectura"
      defaultCollapsed={esNeuropsi || esOptometria}
      hidden={!modOn('antecedentes')}
    >
      <AntecedentesVisualizacion pacienteId={cita.pacienteId || cita.paciente?.id} firmada={firmada} />
    </Section>
  );

  const seccionesNotasClinicas = ([
    ['historial_enfermedad', 'Enfermedad actual', 'enfermedadActual'],
    ['evaluacion', 'Evaluación', 'evaluacionClinica'],
  ] as const).map(([modulo, label, campo]) => {
    const evaluacionHabilitada = modulo === 'evaluacion' && modulosOn?.has(modulo);
    const permiteEditar = editable && (!evaluacionHabilitada || modOn(modulo));
    const condicion = modulosOn?.get(modulo)?.momento === 'PRIMERA_VEZ' ? 'Primera vez' : 'Subsecuente';
    return (
    <Section
      key={modulo}
      orden={ord(modulo)}
      titulo={tituloModulo(modulo, label)}
      defaultCollapsed={modulo !== 'historial_enfermedad' && (esNeuropsi || esOptometria)}
      hidden={!evaluacionHabilitada && !modOn(modulo) && !(modulo === 'historial_enfermedad' && (editable || !!consultaData.enfermedadActual || (!consultaData.condicionConsulta && modulosOn?.get(modulo)?.momento === 'PRIMERA_VEZ')))}
    >
      <div className="grid grid-cols-1 gap-3">
        {evaluacionHabilitada && !modOn(modulo) && <p className="text-sm text-neutral-600">La evaluación solo se puede llenar cuando la condición de la consulta es «{condicion}».</p>}
        {evaluacionHabilitada && modOn(modulo) && !editable && <p className="text-sm text-neutral-600">{firmada ? 'La consulta firmada es de solo lectura.' : 'La evaluación se puede llenar durante la atención.'}</p>}
        <CampoClinico
          etiqueta={modulo === 'historial_enfermedad' ? `${label} (obligatoria)` : label}
          value={consultaData[campo]}
          onChange={v => setConsultaData({ ...consultaData, [campo]: v })}
          disabled={control(campo, permiteEditar).deshabilitado}
        />
        <AccionGuardadoHce control={control(campo, permiteEditar)} editable={permiteEditar}
          {...(campo === 'enfermedadActual' ? { accionEditar: 'Cambiar', etiqueta: 'enfermedad actual' } : {})}
          guardar={() => saveCamposConsulta({ [campo]: consultaData[campo] }, `${label}: datos guardados`)} />
        {campo === 'enfermedadActual' && <HistorialEnfermedadActual heredada={enfermedadGuardada.heredada} versiones={enfermedadGuardada.historial} />}
      </div>
    </Section>
    );
  });

  const seccionPedidos = (
    <Section id="atencion-pedidos" descripcion="Exámenes, procedimientos y referencias." icono={<FlaskConical size={20} />}
      orden={ord('pedidos')} titulo={tituloModulo('pedidos', 'Pedidos / Órdenes')} defaultCollapsed hidden={!modOn('pedidos')}>
      <TabPedidos consultaId={consultaId} editable={editable} />
    </Section>
  );

  if (loading) return <div className="flex items-center justify-center py-24"><div className="animate-spin h-8 w-8 border-2 border-primary-500 border-t-transparent rounded-full" /></div>;

  return (
    <div className="w-full space-y-3 pb-5">
          <ResumenAtencion paciente={paciente} hora={cita.horaInicio} estado={estado} />
          <div ref={sectionsRef} className="flex min-w-0 flex-col gap-2.5">
            <Section orden={ord('consulta')} titulo={tituloModulo('consulta', 'Consulta y motivo de consulta')}>
               <ConsultaSelects data={consultaData} setData={setConsultaData} disabled={consultaControl.deshabilitado} />
              <AccionGuardadoHce control={consultaControl} editable={editable} guardar={saveConsulta} />
            </Section>
            {seccionesNotasClinicas}
            {seccionAntecedentes}
            <Section orden={ord('datos_generales')} titulo={tituloModulo('datos_generales', 'Datos Generales')} defaultCollapsed hidden={!modOn('datos_generales')}>
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <div><span className="text-xs text-gray-500">Nombres</span><p className="font-medium">{paciente?.nombres} {paciente?.apellidos}</p></div>
                <div><span className="text-xs text-gray-500">Identificación</span><p className="font-medium">{paciente?.numeroIdentificacion || '-'}</p></div>
                <div><span className="text-xs text-gray-500">Fecha de nacimiento</span><p className="font-medium">{paciente?.fechaNacimiento ? formatDate(paciente.fechaNacimiento) : '-'}</p></div>
                <div><span className="text-xs text-gray-500">Género</span><p className="font-medium">{paciente?.genero || '-'}</p></div>
                <div><span className="text-xs text-gray-500">Teléfono</span><p className="font-medium">{paciente?.telefono || '-'}</p></div>
                <div><span className="text-xs text-gray-500">Dirección</span><p className="font-medium">{paciente?.direccion || '-'}</p></div>
                <div><span className="text-xs text-gray-500">Grupo sanguíneo</span><p className="font-medium">{paciente?.grupoSanguineo || '-'}</p></div>
                <div><span className="text-xs text-gray-500">Tipo de seguro</span><p className="font-medium">{paciente?.tipoSeguro || '-'}</p></div>
              </div>
            </Section>

            {/* ── ALERGIAS ── */}
            <Section orden={ord('alergias')} titulo={tituloModulo('alergias', 'Alergias')} defaultCollapsed hidden={!modOn('alergias')} keepMounted deferMount>
              <AlergiasPanel alergias={alergias} editable={editable && !!paciente?.id}
                onAgregar={async (datos) => { await hceApi.addAlergia(paciente.id, datos); await refreshAlergias(); }}
                onEliminar={async (id) => { await hceApi.removeAlergia(id); await refreshAlergias(); }} />
            </Section>
            <Section orden={ord('habitos')} titulo={tituloModulo('habitos', 'Hábitos')} defaultCollapsed hidden={!modOn('habitos')} keepMounted deferMount>
              <TabHabitos pacienteId={paciente?.id ?? null} editable={editable} />
            </Section>

            {/* Estas evaluaciones se muestran en cualquier especialidad que el admin las habilite. */}
            <Section orden={ord('eval_neuroconductual')} titulo={tituloModulo('eval_neuroconductual', 'Evaluación neuroconductual')} defaultCollapsed hidden={!modOn('eval_neuroconductual')}>
              <EvalNeuroconductualForm consultaId={consultaId} editable={editable} />
            </Section>

            <Section orden={ord('eval_neuropsicometrica')} titulo={tituloModulo('eval_neuropsicometrica', 'Evaluación neuropsicométrica')} defaultCollapsed hidden={!modOn('eval_neuropsicometrica')}>
              <EvalNeuropsicometricaForm consultaId={consultaId} editable={editable} />
            </Section>

            {/* ── SIGNOS VITALES ── */}
            <Section orden={ord('signos_vitales')} titulo={tituloModulo('signos_vitales', 'Signos Vitales')} defaultCollapsed={esOptometria} hidden={!modOn('signos_vitales')}>
              <fieldset disabled={pendiente !== null} className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 lg:grid-cols-4">
                <Field label="PA" value={signosData.presionArterial} onChange={v => setSignosData({...signosData, presionArterial: v})} disabled={!editable} placeholder="120/80" />
                <Field label="FC" value={signosData.frecuenciaCardiaca} onChange={v => setSignosData({...signosData, frecuenciaCardiaca: v})} disabled={!editable} placeholder="72" />
                <Field label="T°" value={signosData.temperatura} onChange={v => setSignosData({...signosData, temperatura: v})} disabled={!editable} placeholder="36.5" />
                <Field label="Dolor (0-10)" value={signosData.dolorEVA} onChange={v => setSignosData({...signosData, dolorEVA: v})} disabled={!editable} placeholder="0" />
                <Field label="Peso (kg)" value={signosData.peso} onChange={v => setSignosData({...signosData, peso: v, imc: ''})} disabled={!editable} />
                <Field label="Talla (cm)" value={signosData.talla} onChange={v => setSignosData({...signosData, talla: v, imc: ''})} disabled={!editable} />
                <Field label="IMC" value={calcularImc(signosData.peso, signosData.talla)?.toFixed(1) ?? signosData.imc} onChange={() => {}} disabled />
                <Field label="Observaciones" value={signosData.observaciones} onChange={v => setSignosData({...signosData, observaciones: v})} disabled={!editable} />
              </fieldset>
              {editable && <button type="button" disabled={pendiente !== null} onClick={addSignos} className="mt-2 px-4 py-2 bg-primary-800 text-white text-sm rounded-lg hover:bg-primary-900 disabled:opacity-50"><Plus size={14} className="inline mr-1" />Agregar medición</button>}
            </Section>

            {/* ── EXAMEN FÍSICO ── */}
            <Section id="atencion-examen_fisico" descripcion="Evaluación general y hallazgos relevantes." icono={<ClipboardPlus size={20} />} keepMounted
              orden={ord('examen_fisico')} titulo={tituloModulo('examen_fisico', 'Examen Físico')} defaultCollapsed hidden={!modOn('examen_fisico')}>
              <ExamenFisico consultaId={consultaId} regiones={examen} editable={editable} onGuardado={setExamen} />
            </Section>

            {/* Optometría: "Exámenes 2" = Examen Físico + Pedidos/Órdenes */}
            {esOptometria && seccionPedidos}

            {/* ── DIAGNÓSTICOS / 6. DIAGNÓSTICO-DISCUSIÓN (neuropsi) ── */}
            {!esOptometria && seccionDiagnosticos}

            {/* ── TRATAMIENTO (plan SMART para toda especialidad salvo Optometría) ── */}
            {!esOptometria && (
              <Section orden={ord('tratamiento')} titulo={tituloModulo('tratamiento', 'Tratamiento')} defaultCollapsed hidden={!modOn('tratamiento')}>
                {!consultaId ? (
                  <p className="text-sm text-neutral-400">Inicie la atención para registrar el plan de tratamiento.</p>
                ) : (
                  <>
                    <div className="mb-4 space-y-2">
                      <FieldArea
                        label="Tratamientos previos"
                        value={consultaData.tratamientosPrevios}
                        onChange={(v) => setConsultaData({ ...consultaData, tratamientosPrevios: v })}
                        disabled={control('tratamientosPrevios', editable).deshabilitado}
                      />
                      <AccionGuardadoHce control={control('tratamientosPrevios', editable)} editable={editable} etiqueta="antecedentes de tratamiento"
                          guardar={() => saveCamposConsulta(
                            { tratamientosPrevios: consultaData.tratamientosPrevios },
                            'Tratamientos previos guardados',
                          )} />
                    </div>
                    <PlanTratamientoForm consultaId={consultaId} editable={editable} />
                    {paciente?.id && (
                      <div className="mt-3">
                        <TratamientosPublicos pacienteId={paciente.id} miEspecialistaId={espId || undefined} />
                      </div>
                    )}
                  </>
                )}
              </Section>
            )}

            {informeOptometriaVisible && (
              <Section orden={ord('optometria')} titulo={tituloModulo('optometria', 'Informe optométrico')} defaultCollapsed={esOptometria}>
                 <p className="mb-3 text-xs text-neutral-500">Complete los datos y pulse <strong>Agregar informe</strong>.</p>
                <OptometriaInformeForm consultaId={consultaId} editable={editable} onLoaded={recibirInformeOptometria} />
              </Section>
            )}
            {esOptometria && informeOptometriaVisible && (
              <>
                {seccionDiagnosticos}

                <Section orden={ord('tratamiento')} titulo={tituloModulo('tratamiento', 'Tratamiento')} defaultCollapsed hidden={!modOn('tratamiento')}>
                   <FieldArea label="Tratamiento" value={optCierre.tratamiento} onChange={(v) => setOptCierre({ ...optCierre, tratamiento: v })} disabled={control('tratamiento', editable).deshabilitado} />
                   <AccionGuardadoHce control={control('tratamiento', editable)} editable={editable} guardar={() => saveOptCierre('tratamiento', 'Tratamiento')} />
                </Section>

                <Section orden={ord('evaluar')} titulo={tituloModulo('evaluar', 'Evaluar')} defaultCollapsed>
                   <FieldArea label="Evaluación (nota clínica interna)" value={optCierre.evaluacion} onChange={(v) => setOptCierre({ ...optCierre, evaluacion: v })} disabled={control('evaluacion', editable).deshabilitado} />
                   <AccionGuardadoHce control={control('evaluacion', editable)} editable={editable} guardar={() => saveOptCierre('evaluacion', 'Evaluación')} />
                </Section>

                <Section
                  orden={ord('observaciones')}
                  titulo={tituloModulo('observaciones', 'Observaciones')}
                  defaultCollapsed
                  hidden={!modOn('observaciones')}
                >
                   <CampoClinico etiqueta="Observación" value={optCierre.observacion} onChange={(v) => setOptCierre({ ...optCierre, observacion: v })} disabled={control('observacion', editable).deshabilitado} />
                   <AccionGuardadoHce control={control('observacion', editable)} editable={editable} guardar={() => saveOptCierre('observacion', 'Observación')} />
                </Section>
              </>
            )}

            {/* ── RECETA ── */}
            <Section id="atencion-prescripcion" descripcion="Medicamentos, dosis e indicaciones." icono={<Pill size={20} />}
              orden={ord('prescripcion')} titulo={tituloModulo('prescripcion', 'Receta')} defaultCollapsed hidden={!modOn('prescripcion')} keepMounted>
              {consultaId ? (
                <RecetaModal
                  isOpen
                  inline
                  consultaId={consultaId}
                  paciente={paciente}
                  alergiasClinicas={alergias}
                  diagnosticos={diagnosticos}
                  signosVitales={signosData}
                  prescripciones={prescripciones}
                  citaAtendida={recetaBloqueada}
                  onClose={() => {}}
                />
              ) : (
                <p className="text-sm text-neutral-500">
                  Inicie la atención para habilitar el formulario de receta médica oficial.
                </p>
              )}
            </Section>

            {/* ── PEDIDOS ── */}
            {!esNeuropsi && !esOptometria && seccionPedidos}

            {/* ── EVOLUCIÓN ── */}
            <Section orden={ord('evolucion')} titulo={tituloModulo('evolucion', 'Evolución')} defaultCollapsed={esNeuropsi || esOptometria} hidden={!modOn('evolucion')} keepMounted deferMount>
              <EvolucionPanel consultaId={consultaId} evoluciones={evoluciones} editable={editable} onChange={setEvoluciones}
                vacio={estado === 'PENDIENTE' ? 'Inicie la atención para registrar la evolución.' : 'No hay evoluciones registradas en esta consulta.'} />
            </Section>

            {/* ── INDICACIONES ── */}
            {!esNeuropsi && (
            <Section orden={ord('indicaciones')} titulo={tituloModulo('indicaciones', 'Indicaciones')} defaultCollapsed={esOptometria} hidden={!modOn('indicaciones')} keepMounted deferMount>
              <IndicacionesPanel consultaId={consultaId} indicaciones={indicaciones} editable={editable} onChange={setIndicaciones} />
            </Section>
            )}

            {/* ── EXÁMENES / DOCUMENTOS ── */}
            {true && (
            <Section orden={ord('examenes')} titulo={tituloModulo('examenes', 'Exámenes y Documentos Adjuntos')} defaultCollapsed={esOptometria} hidden={!modOn('examenes')}>
              <ExamenesConsulta key={consultaId} consultaId={consultaId} examenes={documentos} editable={editable}
                ocupado={!!pendiente} onGuardar={(examen) => setDocumentos((prev) =>
                  prev.some((item) => item.id === examen.id) ? prev : [...prev, examen])} />
            </Section>
            )}

            {/* ── VACUNAS ── */}
            {!esNeuropsi && (
            <Section orden={ord('vacunas')} titulo={tituloModulo('vacunas', 'Vacunas')} defaultCollapsed hidden={!modOn('vacunas')} keepMounted deferMount>
              <VacunasPanel pacienteId={paciente?.id} vacunas={vacunas} editable={editable} onChange={setVacunas} />
            </Section>
            )}

            {/* ── CONSENTIMIENTOS ── */}
            <Section
              orden={ord('consentimientos')}
              titulo={tituloModulo('consentimientos', 'Consentimientos')}
              defaultCollapsed
              hidden={!modOn('consentimientos')}
              keepMounted deferMount
            >
              <ConsentimientosPanel
                consultaId={consultaId}
                consentimientos={consentimientos}
                editable={editable}
                onChange={setConsentimientos}
              />
            </Section>

            {/* Optometría guarda sus observaciones dentro del informe especializado. */}
            {!esOptometria && (
              <Section
                orden={ord('observaciones')}
                titulo={tituloModulo('observaciones', 'Observaciones')}
                defaultCollapsed
                hidden={!modOn('observaciones')}
              >
                <CampoClinico
                  etiqueta="Observaciones generales de la consulta"
                  value={consultaData.observaciones}
                  onChange={(v) => setConsultaData({ ...consultaData, observaciones: v })}
                   disabled={control('observaciones', editable).deshabilitado}
                />
                 <AccionGuardadoHce control={control('observaciones', editable)} editable={editable && !!consultaId} etiqueta="observaciones"
                     guardar={() => saveCamposConsulta(
                      { observaciones: consultaData.observaciones },
                      'Observaciones guardadas',
                     )} />
              </Section>
            )}

            <Section orden={ord('antecedentes_escritura')} titulo={tituloModulo('antecedentes_escritura', 'Antecedentes — Escritura')}
              encabezado="escritura" icono={<PencilLine size={20} />} descripcion={editable ? 'Borrador editable hasta la firma' : 'Registro de esta consulta'}
              hidden={!modOn('antecedentes_escritura')} defaultCollapsed keepMounted deferMount>
              <AntecedentesEscritura consultaId={consultaId} editable={editable} estado={antecedentesEspecializados} />
            </Section>
            {paciente?.id && (
              <>
                <OcupacionEscolaridadForm pacienteId={paciente.id} editable={editable} defaultCollapsed
                  titulo={tituloModulo('ocupacion_escolaridad', 'Historial ocupacional')} orden={ord('ocupacion_escolaridad')} hidden={!modOn('ocupacion_escolaridad')} />
                <Section titulo={tituloModulo('actividad_funcional', 'Actividad y funcionalidad')} defaultCollapsed orden={ord('actividad_funcional')} hidden={!modOn('actividad_funcional')}>
                  <ActividadFuncionalUnificadaForm pacienteId={paciente.id} editable={editable} />
                </Section>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="hce-acciones sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-white p-2 shadow-md sm:px-4">
            <div className="flex flex-wrap items-center gap-2">
              {!finalizado && <AccionesInicioAtencion cita={cita} estado={estado} puedeGestionar={puedeGestionar} onCambiar={cambiarEstado} />}
              <button type="button" onClick={onClose} className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm"><X size={16} /> Cerrar</button>
              {consultaId && firmada && (
                <>
                  <button
                    onClick={() => hceApi.descargarConsultaPdf(consultaId).catch((e: any) => toast.error(e.message))}
                    className="px-3 py-2 border rounded-lg text-sm flex items-center gap-1 hover:bg-neutral-50"
                  >
                    <FileDown size={14} /> Descargar HC
                  </button>
                  <button
                    onClick={() => setShowCertificado(true)}
                    className="px-3 py-2 border rounded-lg text-sm flex items-center gap-1 hover:bg-neutral-50"
                  >
                    <FileText size={14} /> Certificado
                  </button>
                  <button
                    onClick={() => setShowDerivacion(true)}
                    className="px-3 py-2 border rounded-lg text-sm flex items-center gap-1 hover:bg-neutral-50"
                  >
                    <Share2 size={14} /> Derivar
                  </button>
                  <button
                    onClick={() => setShowAlta(true)}
                    className="px-3 py-2 border border-danger-200 text-danger-600 rounded-lg text-sm flex items-center gap-1 hover:bg-danger-50"
                  >
                    <UserMinus size={14} /> Alta
                  </button>
                  {esOptometria && informeOptometria && (
                    <button
                      onClick={() => hceApi.descargarDevolucionPdf(consultaId).catch((e: any) => toast.error(e.message))}
                      className="px-3 py-2 bg-primary-800 text-white rounded-lg text-sm flex items-center gap-1 hover:bg-primary-900"
                    >
                      <FileDown size={14} /> Devolución de resultados
                    </button>
                  )}
                </>
              )}
            </div>
            {estado === 'ATENDIDA' || !puedeGestionar ? (
              <div role="status" className={`flex items-center gap-2 text-sm ${estado === 'ATENDIDA' ? 'font-medium text-success-700' : 'text-warning-600'}`}>
                {estado === 'ATENDIDA' ? <Check size={16} aria-hidden="true" /> : <AlertTriangle size={16} aria-hidden="true" />}
                {estado === 'ATENDIDA' ? 'Cita atendida' : `Solo se pueden atender citas del día de hoy (${todayStr()})`}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {esOptometria && estado === 'EN_ATENCION' && !firmada && (
                  <button
                    onClick={() => setShowObsDevolucion(true)}
                    className={`px-3 py-2 border rounded-lg text-sm flex items-center gap-1 hover:bg-neutral-50 ${
                      String(informeOptometria?.recomendaciones || '').trim() ? '' : 'border-warning-300 text-warning-700 bg-warning-50'
                    }`}
                  >
                    <MessageSquare size={14} /> Observaciones de devolución
                  </button>
                )}
                {estado === 'EN_ATENCION' && !firmada && (
                  <>
                  <button type="button" onClick={saveConsulta} disabled={!!pendiente || !consultaId}
                    className="inline-flex items-center gap-2 rounded-lg border border-primary-300 px-4 py-2 text-sm font-medium text-primary-800 hover:bg-primary-50 disabled:opacity-50">
                    <Save size={16} /> Guardar borrador de consulta
                  </button>
                  <button type="button"
                    onClick={async () => {
                       if (pendiente) return;
                       if (!consultaId) {
                        toast.error('No hay consulta HCE');
                        return;
                      }
                      if (!consultaData.motivoConsulta?.trim()) {
                        toast.error('Complete el motivo de consulta antes de firmar');
                        return;
                      }
                       const errorConsulta = validarConsulta(true);
                      if (errorConsulta) {
                        toast.error(errorConsulta);
                        return;
                      }
                      if (esOptometria) {
                        const informe: any = await hceApi.getOptometria(consultaId).catch(() => null);
                        if (!String(informe?.recomendaciones || '').trim()) {
                          setShowObsDevolucion(true);
                          toast.error('Registre las observaciones / recomendaciones adicionales de la devolución antes de firmar');
                          return;
                        }
                      }
                      try {
                        await apiClient(`/hce/consulta/${consultaId}`, {
                          method: 'PATCH',
                           body: JSON.stringify(datosConsulta),
                        });
                      } catch (e: any) {
                        toast.error(e.message);
                        return;
                      }
                      setShowFirma(true);
                    }}
                    className="flex items-center gap-2 rounded-lg bg-success-700 px-4 py-2 text-sm font-medium text-white hover:bg-success-800"
                  >
                    <Lock size={14} /> Firmar y finalizar
                  </button>
                  </>
                )}
              </div>
            )}
          </div>
      <FirmaDigitalModal
        isOpen={showFirma}
        onClose={() => setShowFirma(false)}
        onFirmar={handleFirmar}
      />
      <ObservacionesDevolucionModal
        isOpen={showObsDevolucion}
        consultaId={consultaId}
        editable={editable}
        initialValue={informeOptometria?.recomendaciones || ''}
        onClose={() => setShowObsDevolucion(false)}
        onSaved={(value) =>
          setInformeOptometria((prev: any) => ({ ...(prev || {}), recomendaciones: value }))
        }
      />
      <CertificadoMedicoModal
        isOpen={showCertificado}
        consultaId={consultaId}
        onClose={() => setShowCertificado(false)}
      />
      <AltaPacienteModal
        isOpen={showAlta}
        pacienteId={paciente?.id || cita.pacienteId || null}
        especialidad={especialidad}
        onClose={() => setShowAlta(false)}
      />
      <DerivacionModal
        isOpen={showDerivacion}
        pacienteId={paciente?.id || cita.pacienteId || null}
        consultaId={consultaId}
        especialistaOrigenId={espId}
        onClose={() => setShowDerivacion(false)}
      />
    </div>
  );
}
