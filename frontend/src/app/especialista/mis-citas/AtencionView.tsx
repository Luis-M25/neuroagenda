'use client';
import { Field, FieldArea } from './CamposAtencion';
import { HistorialEnfermedadActual, type VersionEnfermedadActual } from '@/components/hce/HistorialEnfermedadActual';
import { ConsultaSelects } from './ConsultaSelects';
import { atencionRemota, esLlamada, requierePresencial, requiereSubsecuente, tipoAtencionVisible } from './consulta-opciones';
import { ExamenFisico } from './ExamenFisico';
import { ResumenAtencion } from './ResumenAtencion';
import { calcularImc, prepararSignosVitales } from './signos-vitales';
import { AccionGuardadoHce } from '@/components/hce/AccionGuardadoHce';
import { useGuardadoHce } from '@/components/hce/useGuardadoHce';
import TabHabitos from './tabs/TabHabitos';
import { SeccionHce as Section } from '@/components/hce/SeccionHce';
import { ModulosEvaluacionEspecializada } from '@/components/hce/EvaluacionEspecializadaForm';

import { useEffect, useRef, useState } from 'react';
import { apiClient, hceApi } from '@/lib/api-client';
import { avisarPdfPendiente, type EstadoPdfHce } from './avisar-pdf-pendiente';
import { toast } from 'sonner';
import { X, Plus, Trash2, Search, ChevronDown, AlertTriangle, Lock, FileDown, FileText, UserMinus, Share2, Check, MessageSquare, ClipboardPlus, FlaskConical, Pill, Save } from 'lucide-react';
import { FirmaDigitalModal } from '@/components/hce/FirmaDigitalModal';
import { ObservacionesDevolucionModal } from '@/components/hce/ObservacionesDevolucionModal';
import EvalNeuroconductualForm from '@/components/hce/EvalNeuroconductualForm';
import EvalNeuropsicometricaForm from '@/components/hce/EvalNeuropsicometricaForm';
import DiscusionDiagnosticaForm from '@/components/hce/DiscusionDiagnosticaForm';
import PlanTratamientoForm from '@/components/hce/PlanTratamientoForm';
import TratamientosPublicos from '@/components/hce/TratamientosPublicos';
import OptometriaInformeForm from '@/components/hce/OptometriaInformeForm';
import { RecetaModal } from '@/components/hce/RecetaModal';
import { CertificadoMedicoModal } from '@/components/hce/CertificadoMedicoModal';
import { AltaPacienteModal, DerivacionModal } from '@/components/hce/AltaDerivacionModals';
import { formatDate, todayStr } from '@/lib/utils';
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
  const [antecedentes, setAntecedentes] = useState<any[]>([]);
  const [alergias, setAlergias] = useState<any[]>([]);
  const [enfermedadGuardada, setEnfermedadGuardada] = useState<{ heredada: boolean; historial: VersionEnfermedadActual[] }>({ heredada: false, historial: [] });
  const [areasExamen, setAreasExamen] = useState<string[]>([]);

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
  const [diagnosticosPrevios, setDiagnosticosPrevios] = useState<HistorialDiagnostico[]>([]);
  const [discusionDiagnostica, setDiscusionDiagnostica] = useState<any>(null);
  const [cieSearch, setCieSearch] = useState('');
  const [cieResults, setCieResults] = useState<any[]>([]);
  const [cieLoading, setCieLoading] = useState(false);
  const [diagSistema, setDiagSistema] = useState<'CIE10' | 'DSM5'>('CIE10');
  const [diagEstado, setDiagEstado] = useState<'DEFINITIVO' | 'PRESUNTIVO'>('PRESUNTIVO');
  const [diagForm, setDiagForm] = useState({ codigoCIE10: '', descripcion: '', tipo: 'PRINCIPAL', esPrincipal: false });

  // ── Receta ──
  const [prescripciones, setPrescripciones] = useState<any[]>([]);

  // ── Evolución ──
  const [pedidos, setPedidos] = useState<any[]>([]);
  const [pedForm, setPedForm] = useState({ tipo: 'LABORATORIO', descripcion: '', urgente: false });

  const [evoluciones, setEvoluciones] = useState<any[]>([]);
  const [evolForm, setEvolForm] = useState({ nota: '' });

  // ── Indicaciones ──
  const [indicaciones, setIndicaciones] = useState<any[]>([]);
  const [indForm, setIndForm] = useState({ tipo: 'RECOMENDACION', descripcion: '' });

  // ── Documentos ──
  const [documentos, setDocumentos] = useState<any[]>([]);
  const [filasExamen, setFilasExamen] = useState<string[]>(['']);
  const [vacunas, setVacunas] = useState<any[]>([]);
  const [vacForm, setVacForm] = useState({ nombre: '', fecha: '', dosis: '', lote: '' });
  const [consentimientos, setConsentimientos] = useState<any[]>([]);

  // ── Examen Físico ──
  const [examen, setExamen] = useState<Record<string, string>>({});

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
  const examenControl = control('examen', editable);
  const finalizado = ['ATENDIDA', 'CANCELADA', 'NO_ASISTIO'].includes(estado);
  const recetaBloqueada = estado === 'ATENDIDA';
  const hoyEcuador = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guayaquil' }).format(new Date());

  const validarConsulta = (): string | null => {
    if (requiereSubsecuente(consultaData.tipoConsulta) && consultaData.condicionConsulta !== 'Subsecuente') {
      return 'Seleccione la condición Subsecuente para este tipo de consulta';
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
    if (!consultaData.enfermedadActual.trim()) return 'Registre Enfermedad actual antes de guardar o firmar';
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
  // null significa que la configuración no pudo cargarse; un Set vacío significa que
  // el administrador deshabilitó todos los módulos y debe respetarse como tal.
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
  const numModulo = (key: string) => ordenes.has(key) ? `${ord(key) + 1}. ` : '';
  const tituloModulo = (key: string, label: string) => `${numModulo(key)}${label}`;
  const diagModuleOn = modOn('diagnosticos') || modOn('diagnostico_discusion');
  const diagnosticoOrdenKey = modOn('diagnosticos') ? 'diagnosticos' : 'diagnostico_discusion';
  const diagnosticosPreviosVisibles = filtrarDiagnosticosPrevios(diagnosticosPrevios, consultaId);

  // Hidrata las secciones de cierre de optometría con lo ya guardado, sin pisar
  // lo que el doctor esté escribiendo en ese momento.
  useEffect(() => {
    if (!informeOptometria) return;
    setOptCierre((prev) => ({
      diagnosticoAO: prev.diagnosticoAO || informeOptometria.diagnosticoAO || '',
      tratamiento: prev.tratamiento || informeOptometria.tratamiento || '',
      evaluacion: prev.evaluacion || informeOptometria.evaluacion || '',
      observacion: prev.observacion || informeOptometria.observacion || '',
    }));
  }, [informeOptometria]);

  // Carga el informe de optometría aunque el acordeón del formulario esté colapsado
  // (lo necesitan las secciones de cierre y el botón de devolución de resultados).
  useEffect(() => {
    if (!esOptometria || !consultaId) return;
    let active = true;
    hceApi.getOptometria(consultaId)
      .then((d) => { if (active) {
        setInformeOptometria(d ?? null);
        setGuardadas((prev) => [...prev, ...['diagnosticoAO', 'tratamiento', 'evaluacion', 'observacion'].filter((campo) => typeof d?.[campo] === 'string' && d[campo].trim())]);
      } })
      .catch(() => { /* aún no hay informe */ });
    return () => { active = false; };
  }, [esOptometria, consultaId, setGuardadas]);

  // Diagnóstico libre de la discusión diagnóstica (Neuropsicología): sirve como
  // respaldo para la receta cuando aún no se ha agregado un CIE-10/DSM-5.
  useEffect(() => {
    if (!consultaId) return;
    let active = true;
    hceApi.getDiscusionDiagnostica(consultaId)
      .then((d) => { if (active) setDiscusionDiagnostica(d ?? null); })
      .catch(() => { /* aún no hay discusión guardada */ });
    return () => { active = false; };
  }, [consultaId]);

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
        setAntecedentes(Array.isArray(hc?.antecedentes) ? hc.antecedentes : []);

        const alergiasRegistradas = await hceApi.getAlergias(p.id).catch(() => []);
        if (!activa) return;
        const rawAlergias = hc?.alergias;
        if (Array.isArray(alergiasRegistradas) && alergiasRegistradas.length > 0) {
          setAlergias(alergiasRegistradas);
        } else if (Array.isArray(rawAlergias)) {
          setAlergias(rawAlergias);
        } else if (typeof rawAlergias === 'string' && rawAlergias.trim()) {
          setAlergias(rawAlergias.split(',').map((s: string) => ({ descripcion: s.trim(), gravedad: 'MODERADA', activa: true })));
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
          ...(full.efAreas?.length || full.efObsGeneral != null || Object.entries(full).some(([campo, valor]) => campo.startsWith('ef') && typeof valor === 'string' && valor.trim() && valor !== 'NO_EVALUADO') ? ['examen'] : []),
        ]);
        setFirmada(!!full.firmada);
        setEnfermedadGuardada({ heredada: !full.enfermedadActual?.trim() && !!full.enfermedadActualPrevia, historial: full.historialEnfermedadActual ?? [] });
        setAreasExamen(full.efAreas ?? []);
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
        setPedidos(full.pedidos || []);
        setEvoluciones(full.evoluciones || []);
        setIndicaciones(full.indicaciones || []);
        setDocumentos(full.examenes || []);
        setConsentimientos(full.consentimientos || []);
        setExamen({
          efEstadoGeneral: full.efEstadoGeneral || 'NO_EVALUADO', efCardiovascular: full.efCardiovascular || 'NO_EVALUADO',
          efRespiratorio: full.efRespiratorio || 'NO_EVALUADO', efAbdomen: full.efAbdomen || 'NO_EVALUADO',
          efNeurologico: full.efNeurologico || 'NO_EVALUADO', efExtremidades: full.efExtremidades || 'NO_EVALUADO',
          efPiel: full.efPiel || 'NO_EVALUADO', efCabezaCuello: full.efCabezaCuello || 'NO_EVALUADO',
          efObsGeneral: full.efObsGeneral || '', efObsCardio: full.efObsCardio || '', efObsResp: full.efObsResp || '',
          efObsAbdomen: full.efObsAbdomen || '', efObsNeuro: full.efObsNeuro || '', efObsExtrem: full.efObsExtrem || '',
          efObsPiel: full.efObsPiel || '', efObsCabeza: full.efObsCabeza || '',
        });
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

  // Diagnósticos de consultas anteriores: referencia clínica de solo lectura en la cita actual.
  useEffect(() => {
    if (!paciente?.id) {
      setDiagnosticosPrevios([]);
      return;
    }
    let activa = true;
    hceApi.getHistorialDiagnosticos(paciente.id)
      .then((lista) => { if (activa) setDiagnosticosPrevios(Array.isArray(lista) ? lista : []); })
      .catch(() => { if (activa) setDiagnosticosPrevios([]); });
    return () => { activa = false; };
  }, [paciente?.id]);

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

  const refreshAntecedentes = async () => {
    if (!paciente?.id) return;
    const list = await hceApi.getAntecedentes(paciente.id).catch(() => []);
    setAntecedentes(Array.isArray(list) ? list : []);
  };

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
      toast.success(`Cita ${nuevo}`);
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
    const { evaluacionClinica, tratamientosPrevios, ...datos } = datosConsulta;
    const guardada = await apiClient<typeof consultaData & { historialEnfermedadActual?: VersionEnfermedadActual[] }>(`/hce/consulta/${consultaId}`, { method: 'PATCH', body: JSON.stringify(datos) });
    setConsultaData((prev) => ({ ...prev, motivoConsulta: guardada.motivoConsulta, enfermedadActual: guardada.enfermedadActual }));
    setEnfermedadGuardada({ heredada: false, historial: guardada.historialEnfermedadActual ?? [] });
    registrarGuardado(['consulta', 'enfermedadActual']);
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

  const saveExamen = () => ejecutar('examen', async () => {
    if (!consultaId) return;
    await apiClient(`/hce/consulta/${consultaId}`, { method: 'PATCH', body: JSON.stringify({ ...examen, efAreas: areasExamen }) });
    registrarGuardado(['examen']);
    toast.success('Examen guardado');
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
      setCieResults([]);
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

  const addPedido = async () => {
    if (!consultaId || !pedForm.descripcion) return;
    const d = await apiClient(`/hce/consulta/${consultaId}/pedido`, { method: 'POST', body: JSON.stringify(pedForm) });
    setPedidos([...pedidos, d]);
    setPedForm({ tipo: 'LABORATORIO', descripcion: '', urgente: false });
  };

  const addEvolucion = () => ejecutar('evolucion', async () => {
    if (!consultaId || !evolForm.nota.trim()) return;
    const d = await apiClient(`/hce/consulta/${consultaId}/evolucion`, { method: 'POST', body: JSON.stringify(evolForm) });
    setEvoluciones((prev) => [...prev, d]);
    setEvolForm({ nota: '' });
  });

  const addIndicacion = () => ejecutar('indicacion', async () => {
    if (!consultaId || !indForm.descripcion.trim()) return;
    const d = await apiClient(`/hce/consulta/${consultaId}/indicacion`, { method: 'POST', body: JSON.stringify(indForm) });
    setIndicaciones((prev) => [...prev, d]);
    setIndForm({ tipo: 'RECOMENDACION', descripcion: '' });
  });

  const addVacuna = () => ejecutar('vacuna', async () => {
    if (!paciente?.id || !vacForm.nombre) return;
    if (!vacForm.fecha || vacForm.fecha < hoyEcuador) {
      toast.error('Seleccione una fecha de vacunación desde hoy en adelante');
      return;
    }
    const d = await apiClient<any>(`/hce/paciente/${paciente.id}/vacunas`, {
      method: 'POST',
      body: JSON.stringify({ ...vacForm, dosis: vacForm.dosis || undefined, lote: vacForm.lote || undefined }),
    });
    setVacunas((prev) => [...prev, d].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))));
    setVacForm({ nombre: '', fecha: '', dosis: '', lote: '' });
    toast.success('Vacuna registrada');
  });

  const guardarExamenes = () => ejecutar('documentos', async () => {
    if (!consultaId) return;
    const nombres = filasExamen.map((f) => f.trim()).filter(Boolean);
    if (nombres.length === 0) { toast.error('Escriba al menos un nombre de examen'); return; }
    const agregados = await apiClient<typeof documentos>(`/hce/consulta/${consultaId}/examenes`, {
      method: 'POST', body: JSON.stringify({ nombres }),
    });
    setDocumentos((prev) => [...prev, ...agregados]);
    setFilasExamen(['']);
    toast.success('Exámenes agregados');
  });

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
      titulo={tituloModulo(
        diagnosticoOrdenKey,
        diagnosticoOrdenKey === 'diagnostico_discusion' ? 'Diagnóstico - Discusión Diagnóstica' : 'Diagnósticos',
      )}
      defaultCollapsed={esOptometria}
      hidden={!diagModuleOn}
    >
      {editable && diagModuleOn && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">Diagnóstico codificado (CIE-10/DSM-5)</p>
          <div className="flex flex-wrap gap-2 items-center">
            <div className="flex rounded-lg border overflow-hidden">
              {(['CIE10', 'DSM5'] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => { setDiagSistema(s); setCieSearch(''); setCieResults([]); setDiagForm({ ...diagForm, codigoCIE10: '', descripcion: '' }); }}
                  className={`px-3 py-1.5 text-xs font-medium ${diagSistema === s ? 'bg-primary-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'}`}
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
            <Search size={14} className="absolute left-2 top-2.5 text-gray-400" />
            <TextoInput value={cieSearch} onChange={e => { setCieSearch(e.target.value); setDiagForm({...diagForm, codigoCIE10: '', descripcion: ''}); }} placeholder={diagSistema === 'DSM5' ? 'Buscar DSM-5...' : 'Buscar CIE-10...'} className="w-full pl-8 border rounded-lg px-3 py-2 text-sm" />
          </div>
          {cieSearch.trim() && (
            <div className="border rounded-lg max-h-36 overflow-y-auto">
              {cieLoading ? (
                <div className="px-3 py-2 text-xs text-gray-500">Buscando...</div>
              ) : cieResults.length === 0 ? (
                <div className="px-3 py-2 text-xs text-gray-500">Sin resultados para “{cieSearch.trim()}”.</div>
              ) : (
                cieResults.map((r: any) => (
                  <button key={`${r.codigo}-${r.descripcion}`} onClick={() => { setDiagForm({...diagForm, codigoCIE10: r.codigo, descripcion: r.descripcion}); setCieSearch(''); setCieResults([]); }} className="w-full text-left px-3 py-1.5 text-xs hover:bg-gray-50 border-b last:border-0">
                    <span className="font-mono text-blue-600">{r.codigo}</span> — {r.descripcion}
                  </button>
                ))
              )}
            </div>
          )}
          {diagForm.codigoCIE10 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-mono bg-blue-50 text-blue-700 px-2 py-1 rounded">{diagSistema} {diagForm.codigoCIE10}</span>
              <span className="text-sm text-gray-600 flex-1">{diagForm.descripcion}</span>
              <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={diagForm.esPrincipal} onChange={e => setDiagForm({...diagForm, esPrincipal: e.target.checked})} /> Principal</label>
              <button onClick={addDiagnostico} className="px-3 py-1 bg-green-600 text-white text-xs rounded-lg flex items-center gap-1"><Plus size={12} /> Agregar</button>
            </div>
          )}
        </div>
      )}
      {diagModuleOn && (
        <div className="mt-3">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-gray-400">Historial de diagnósticos</p>
          {diagnosticos.length === 0 ? (
            <p className="text-xs text-gray-400">Aún no hay diagnósticos registrados en esta consulta.</p>
          ) : (
            <div className="relative space-y-3">
              <div className="absolute left-[5px] top-1 bottom-1 w-px bg-gray-200" />
              {[...diagnosticos]
                .sort((a: any, b: any) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
                .map((d: any, index: number) => {
                  const cerrado = d.estado === 'DEFINITIVO';
                  const sistema = d.sistema === 'DSM5' ? 'DSM-5' : 'CIE-10';
                  const codigo = d.codigo || d.codigoCIE10 || '';
                  return (
                    <div key={d.id} className="relative pl-6">
                      <span className={`absolute left-0 top-2 h-2.5 w-2.5 rounded-full border-2 ${cerrado ? 'border-green-500 bg-green-500' : 'border-amber-400 bg-white'}`} />
                      <div className={`rounded-lg border px-3 py-2 ${cerrado ? 'bg-white' : 'border-amber-200 bg-amber-50/40'}`}>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-mono font-bold text-gray-700">
                            Diagnóstico {String(index + 1).padStart(3, '0')}
                          </span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${cerrado ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                            {cerrado ? 'Definitivo · cerrado' : 'Temporal · presuntivo'}
                          </span>
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-700">
                            {sistema}
                          </span>
                          {d.esPrincipal && (
                            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-semibold text-blue-800">
                              Principal
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-gray-800">
                          {codigo && <span className="font-mono">{codigo}</span>}
                          {codigo && d.descripcion ? ' — ' : ''}
                          {d.descripcion}
                        </p>
                        <div className="mt-1 space-y-0.5 text-[11px] text-gray-500">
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
                                className="flex items-center gap-1 rounded-lg bg-green-600 px-2.5 py-1 text-xs text-white hover:bg-green-700"
                              >
                                <Check size={12} /> Marcar definitivo
                              </button>
                            )}
                            <button
                              onClick={() => removeDiag(d.id)}
                              className="flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs text-red-600 hover:bg-red-50"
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
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-gray-400">
            Diagnósticos de consultas anteriores
          </p>
          {diagnosticosPreviosVisibles.some((d) => !d.descripcion) && (
            <p className="mb-2 text-[11px] text-gray-500">
              Por privacidad, los diagnósticos de otros especialistas muestran solo el código.
            </p>
          )}
          <div className="space-y-1.5">
            {diagnosticosPreviosVisibles.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center gap-2 rounded-lg border bg-gray-50 px-3 py-2 text-xs">
                <span className="rounded border bg-white px-1.5 py-0.5 text-[10px] font-semibold text-gray-600">
                  {d.sistema === 'DSM5' ? 'DSM-5' : 'CIE-10'}
                </span>
                <span className="font-mono font-semibold text-gray-700">{d.codigo}</span>
                <span className="text-gray-700">
                  {d.descripcion || <span className="italic text-gray-400">Descripción reservada</span>}
                </span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${d.estado === 'PRESUNTIVO' ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>
                  {d.estado === 'PRESUNTIVO' ? 'Presuntivo' : 'Definitivo'}
                </span>
                <span className="ml-auto text-gray-500">
                  {formatFechaHora(d.fecha)}{d.especialidad ? ` · ${d.especialidad}` : ''}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      {modOn('diagnostico_discusion') && (
        <div className="mt-3 pt-3 border-t">
          <DiscusionDiagnosticaForm consultaId={consultaId} editable={editable} onSaved={setDiscusionDiagnostica} />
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
      titulo={tituloModulo('antecedentes', 'Antecedentes')}
      defaultCollapsed={esNeuropsi || esOptometria}
      hidden={!modOn('antecedentes')}
    >
      <AntecedentesPanel
        pacienteId={paciente?.id}
        antecedentes={antecedentes}
        editable={editable}
        onChanged={refreshAntecedentes}
      />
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
        {campo === 'enfermedadActual' && <HistorialEnfermedadActual heredada={enfermedadGuardada.heredada} versiones={enfermedadGuardada.historial} />}
        {evaluacionHabilitada && !modOn(modulo) && <p className="text-sm text-neutral-600">La evaluación solo se puede llenar cuando la condición de la consulta es «{condicion}».</p>}
        {evaluacionHabilitada && modOn(modulo) && !editable && <p className="text-sm text-neutral-600">{firmada ? 'La consulta firmada es de solo lectura.' : 'La evaluación se puede llenar durante la atención.'}</p>}
        <FieldArea
          label={modulo === 'historial_enfermedad' ? `${label} (obligatoria)` : label}
          value={consultaData[campo]}
          onChange={v => setConsultaData({ ...consultaData, [campo]: v })}
          disabled={control(campo, permiteEditar).deshabilitado}
        />
        <AccionGuardadoHce control={control(campo, permiteEditar)} editable={permiteEditar}
          {...(campo === 'enfermedadActual' ? { accionEditar: 'Cambiar', etiqueta: 'enfermedad actual' } : {})}
          guardar={() => saveCamposConsulta({ [campo]: consultaData[campo] }, `${label}: datos guardados`)} />
      </div>
    </Section>
    );
  });

  const seccionPedidos = (
    <Section id="atencion-pedidos" descripcion="Exámenes, procedimientos y referencias." icono={<FlaskConical size={20} />}
      orden={ord('pedidos')} titulo={tituloModulo('pedidos', 'Pedidos / Órdenes')} defaultCollapsed hidden={!modOn('pedidos')}>
      {editable && (
        <div className="hce-grupo grid items-end gap-3 sm:grid-cols-[minmax(9rem,1fr)_minmax(0,2fr)]">
          <label className="hce-etiqueta">Tipo de orden<select value={pedForm.tipo} onChange={e => setPedForm({...pedForm, tipo: e.target.value})}>
            {['LABORATORIO','IMAGEN','ECOGRAFIA','TOMOGRAFIA','RESONANCIA','INTERCONSULTA','PROCEDIMIENTO','OTRO'].map(t => <option key={t}>{t}</option>)}
          </select></label>
          <label className="hce-etiqueta">Descripción<TextoInput value={pedForm.descripcion} onChange={e => setPedForm({...pedForm, descripcion: e.target.value})} placeholder="Detalle de lo solicitado" /></label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={pedForm.urgente} onChange={e => setPedForm({...pedForm, urgente: e.target.checked})} /> Urgente</label>
          <button type="button" onClick={addPedido} className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-800 px-3 py-2 text-sm font-medium text-white sm:justify-self-end"><Plus size={16} />Agregar orden</button>
        </div>
      )}
      {pedidos.map((p: any) => (
        <div key={p.id} className="flex items-center justify-between bg-gray-50 rounded-lg p-2 mt-1 text-sm">
          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">{p.tipo}</span>
          <span className="flex-1 ml-2">{p.descripcion}</span>
          {p.urgente && <span className="text-xs text-red-500 font-bold">URGENTE</span>}
          {editable && <button onClick={async () => { await apiClient(`/hce/pedido/${p.id}`, { method: 'DELETE' }); setPedidos(d => d.filter(x => x.id !== p.id)); }}><Trash2 size={14} className="text-red-500" /></button>}
        </div>
      ))}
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

            {/* ── ALERGIAS ── */}
            <Section
              orden={ord('alergias')}
              titulo={tituloModulo('alergias', 'Alergias')}
              defaultCollapsed
              hidden={!modOn('alergias')}
            >
              <AlergiasPanel
                pacienteId={paciente?.id}
                alergias={alergias}
                editable={editable}
                onChanged={refreshAlergias}
              />
            </Section>
            <Section orden={ord('habitos')} titulo={tituloModulo('habitos', 'Hábitos')} defaultCollapsed hidden={!modOn('habitos')}>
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
              {editable && <button type="button" disabled={pendiente !== null} onClick={addSignos} className="mt-2 px-4 py-2 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-700 disabled:opacity-50"><Plus size={14} className="inline mr-1" />Agregar medición</button>}
            </Section>

            {/* ── EXAMEN FÍSICO ── */}
            <Section id="atencion-examen_fisico" descripcion="Evaluación general y hallazgos relevantes." icono={<ClipboardPlus size={20} />}
              orden={ord('examen_fisico')} titulo={tituloModulo('examen_fisico', 'Examen Físico')} defaultCollapsed hidden={!modOn('examen_fisico')}>
              <ExamenFisico datos={examen} seleccionadas={areasExamen} editable={!examenControl.deshabilitado}
                onAgregar={(area) => setAreasExamen((prev) => [...prev, area])}
                onChange={(campo, valor) => setExamen((prev) => ({ ...prev, [campo]: valor }))} />
              <AccionGuardadoHce control={examenControl} editable={editable} guardar={saveExamen} etiqueta="examen" />
            </Section>

            {/* Optometría: "Exámenes 2" = Examen Físico + Pedidos/Órdenes */}
            {esOptometria && seccionPedidos}

            {/* ── DIAGNÓSTICOS / 6. DIAGNÓSTICO-DISCUSIÓN (neuropsi) ── */}
            {!esOptometria && seccionDiagnosticos}

            {/* ── TRATAMIENTO (plan SMART para toda especialidad salvo Optometría) ── */}
            {!esOptometria && (
              <Section orden={ord('tratamiento')} titulo={tituloModulo('tratamiento', 'Tratamiento')} defaultCollapsed hidden={!modOn('tratamiento')}>
                {!consultaId ? (
                  <p className="text-sm text-gray-400">Inicie la atención para registrar el plan de tratamiento.</p>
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

            {/* ── OPTOMETRÍA: Historia Clínica Optometría ── */}
            {esOptometria && modOn('optometria') && (
              <>
                <Section orden={ord('optometria')} titulo={tituloModulo('optometria', 'Informe optométrico')} defaultCollapsed={esOptometria}>
                  <p className="text-xs text-gray-500 mb-3">
                    Flujo de atención: complete los datos y pulse <strong>Agregar Informe</strong>.
                  </p>
                  <OptometriaInformeForm consultaId={consultaId} editable={editable} onLoaded={setInformeOptometria} />
                </Section>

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
                   <FieldArea label="Observación" value={optCierre.observacion} onChange={(v) => setOptCierre({ ...optCierre, observacion: v })} disabled={control('observacion', editable).deshabilitado} />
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
                  diagnosticos={diagnosticos}
                  diagnosticoDiscusion={discusionDiagnostica?.diagnosticoClinico || ''}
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
            <Section orden={ord('evolucion')} titulo={tituloModulo('evolucion', 'Evolución')} defaultCollapsed={esNeuropsi || esOptometria} hidden={!modOn('evolucion')}>
              {!editable && evoluciones.length === 0 && <p className="text-sm text-neutral-600">{estado === 'PENDIENTE' ? 'Inicie la atenci?n para registrar la evoluci?n.' : 'No hay evoluciones registradas en esta consulta.'}</p>}
              {editable && (
                <div className="space-y-2">
                  <FieldArea label="Evolución del paciente" value={evolForm.nota} onChange={v => setEvolForm({ nota: v })} />
                   <button type="button" disabled={!!pendiente || !evolForm.nota.trim()} onClick={addEvolucion} className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg disabled:opacity-50"><Plus size={14} className="inline mr-1" />Agregar evolución</button>
                </div>
              )}
              {evoluciones.map((ev: any) => (
                <div key={ev.id} className="bg-gray-50 rounded-lg p-3 mt-2 text-sm space-y-1">
                  <p className="text-gray-900 whitespace-pre-wrap">
                    {ev.nota || [ev.subjetivo, ev.objetivo, ev.analisis, ev.plan].filter(Boolean).join('\n')}
                  </p>
                  <p className="text-[10px] text-gray-400">{new Date(ev.createdAt).toLocaleString('es-EC')}</p>
                </div>
              ))}
            </Section>

            {/* ── INDICACIONES ── */}
            {!esNeuropsi && (
            <Section orden={ord('indicaciones')} titulo={tituloModulo('indicaciones', 'Indicaciones')} defaultCollapsed={esOptometria} hidden={!modOn('indicaciones')}>
              {editable && (
                <div className="flex gap-2">
                  <select value={indForm.tipo} onChange={e => setIndForm({...indForm, tipo: e.target.value})} className="border rounded-lg px-3 py-2 text-sm">
                    {['REPOSO','DIETA','CONTROL','RETORNO','RECOMENDACION','FISIOTERAPIA','OTRO'].map(t => <option key={t}>{t}</option>)}
                  </select>
                  <TextoInput value={indForm.descripcion} onChange={e => setIndForm({...indForm, descripcion: e.target.value})} placeholder="Descripción..." className="flex-1 border rounded-lg px-3 py-2 text-sm" />
                   <button type="button" disabled={!!pendiente || !indForm.descripcion.trim()} onClick={addIndicacion} className="inline-flex items-center gap-1 px-3 py-2 bg-green-600 text-white text-sm rounded-lg disabled:opacity-50"><Plus size={14} />Agregar indicación</button>
                </div>
              )}
              {indicaciones.map((ind: any) => (
                <div key={ind.id} className="flex items-center justify-between bg-gray-50 rounded-lg p-2 mt-1 text-sm">
                  <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">{ind.tipo}</span>
                  <span className="flex-1 ml-2">{ind.descripcion}</span>
                  {editable && <button onClick={async () => { await apiClient(`/hce/indicacion/${ind.id}`, { method: 'DELETE' }); setIndicaciones(d => d.filter(x => x.id !== ind.id)); }}><Trash2 size={14} className="text-red-500" /></button>}
                </div>
              ))}
            </Section>
            )}

            {/* ── EXÁMENES / DOCUMENTOS ── */}
            {true && (
            <Section orden={ord('examenes')} titulo={tituloModulo('examenes', 'Exámenes y Documentos Adjuntos')} defaultCollapsed={esOptometria} hidden={!modOn('examenes')}>
              {documentos.length > 0 && (
                <div className="space-y-2 mb-3">
                  {documentos.map((doc: any) => (
                    <div key={doc.id} className="flex items-center justify-between bg-gray-50 rounded-lg p-3 border">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-medium bg-purple-100 text-purple-700 px-2 py-0.5 rounded">{doc.tipoDocumento || doc.tipo || 'LAB'}</span>
                        <span className="text-sm font-medium">{doc.nombre}</span>
                        {doc.resultado && <span className="text-xs text-gray-500">{doc.resultado}</span>}
                        {doc.fecha && <span className="text-[10px] text-gray-400">{new Date(doc.fecha).toLocaleDateString('es-EC')}</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
              {editable && (
                <div className="bg-white rounded-lg border p-4 space-y-3">
                  <p className="text-xs font-medium text-gray-600">Escriba el nombre de cada examen; se numeran automáticamente A), B), C)…</p>
                  {filasExamen.map((valor, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="w-8 text-sm font-bold text-primary-600 shrink-0">{String.fromCharCode(65 + i)})</span>
                      <TextoInput
                        value={valor}
                        disabled={pendiente === 'documentos'}
                        onChange={(e) => setFilasExamen((prev) => prev.map((v, j) => j === i ? e.target.value : v))}
                         placeholder={`Examen ${i + 1}`} maxLength={500}
                        className="flex-1 border rounded-lg px-3 py-2 text-sm"
                      />
                      {filasExamen.length > 1 && (
                         <button type="button" disabled={pendiente === 'documentos'} onClick={() => setFilasExamen((prev) => prev.filter((_, j) => j !== i))} title="Quitar fila" className="p-1 text-red-500 hover:bg-red-50 rounded">
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                  <div className="flex gap-2">
                      <button type="button" disabled={pendiente === 'documentos' || filasExamen.length >= 26} onClick={() => setFilasExamen((prev) => [...prev, ''])} className="inline-flex items-center gap-1 px-3 py-2 border rounded-lg text-sm hover:bg-gray-50"><Plus size={14} /> Agregar fila</button>
                     <button type="button" disabled={!!pendiente || !filasExamen.some((fila) => fila.trim())} onClick={guardarExamenes} className="inline-flex items-center gap-1 px-3 py-2 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-700 disabled:opacity-50"><Plus size={14} /> Agregar exámenes</button>
                  </div>
                </div>
              )}
            </Section>
            )}

            {/* ── VACUNAS ── */}
            {!esNeuropsi && (
            <Section orden={ord('vacunas')} titulo={tituloModulo('vacunas', 'Vacunas')} defaultCollapsed hidden={!modOn('vacunas')}>
              {vacunas.length > 0 && (
                <div className="space-y-2 mb-3">
                  {vacunas.map((v: any) => (
                    <div key={v.id} className="flex items-center justify-between bg-gray-50 rounded-lg p-3 border text-sm">
                      <span className="font-medium">{v.nombre}</span>
                      <span className="text-xs text-gray-500">
                        {v.fecha ? formatDate(String(v.fecha).slice(0, 10) + 'T00:00:00.000Z') : ''}{v.dosis ? ` · ${v.dosis}` : ''}{v.lote ? ` · Lote ${v.lote}` : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {editable && (
                <div className="hce-grupo space-y-3">
                  <div className="grid items-start gap-3 sm:grid-cols-[minmax(0,1.5fr)_minmax(10rem,1fr)] lg:grid-cols-[minmax(0,2fr)_10rem_minmax(0,1fr)_minmax(0,1fr)]">
                    <label className="hce-etiqueta">Vacuna<TextoInput value={vacForm.nombre} onChange={(e) => setVacForm({ ...vacForm, nombre: e.target.value })} placeholder="Nombre de la vacuna" /></label>
                    <label className="hce-etiqueta w-full max-w-44">Fecha de aplicación<input type="date" min={hoyEcuador} required value={vacForm.fecha} onChange={(e) => setVacForm({ ...vacForm, fecha: e.target.value })} /></label>
                    <label className="hce-etiqueta">Dosis<TextoInput value={vacForm.dosis} onChange={(e) => setVacForm({ ...vacForm, dosis: e.target.value })} placeholder="Opcional" /></label>
                    <label className="hce-etiqueta">Lote<TextoInput value={vacForm.lote} onChange={(e) => setVacForm({ ...vacForm, lote: e.target.value })} placeholder="Opcional" /></label>
                  </div>
                  <button type="button" disabled={!!pendiente || !vacForm.nombre.trim() || !vacForm.fecha} onClick={addVacuna} className="inline-flex items-center gap-1 px-3 py-2 bg-primary-600 text-white text-sm rounded-lg hover:bg-primary-700 disabled:opacity-50"><Plus size={14} /> Agregar vacuna</button>
                </div>
              )}
            </Section>
            )}

            {/* ── CONSENTIMIENTOS ── */}
            <Section
              orden={ord('consentimientos')}
              titulo={tituloModulo('consentimientos', 'Consentimientos')}
              defaultCollapsed
              hidden={!modOn('consentimientos')}
            >
              <ConsentimientosPanel
                consultaId={consultaId}
                consentimientos={consentimientos}
                editable={editable}
                onChanged={setConsentimientos}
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
                <FieldArea
                  label="Observaciones generales de la consulta"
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

            <ModulosEvaluacionEspecializada modulos={modulosOn} consultaId={consultaId} editable={editable} visible={modOn} titulo={tituloModulo} orden={ord} />
            {paciente?.id && (
              <>
                <Section titulo={tituloModulo('ocupacion_escolaridad', 'Historial ocupacional')} defaultCollapsed orden={ord('ocupacion_escolaridad')} hidden={!modOn('ocupacion_escolaridad')}>
                  <OcupacionEscolaridadForm pacienteId={paciente.id} especialidad={especialidad} editable={editable} />
                </Section>
                <Section titulo={tituloModulo('actividad_funcional', 'Actividad y funcionalidad')} defaultCollapsed orden={ord('actividad_funcional')} hidden={!modOn('actividad_funcional')}>
                  <ActividadFuncionalUnificadaForm pacienteId={paciente.id} editable={editable} />
                </Section>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-3 shadow-md sm:px-5">
            <div className="flex flex-wrap items-center gap-2">
              {puedeGestionar && !finalizado && ['PENDIENTE', 'CONFIRMADA', 'REAGENDADA', 'EN_ESPERA'].includes(estado) && (
                <button
                  onClick={() => cambiarEstado('EN_ATENCION')}
                  className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700"
                >
                  Atender
                </button>
              )}
              <button type="button" onClick={onClose} className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm"><X size={16} /> Cerrar</button>
              {consultaId && firmada && (
                <>
                  <button
                    onClick={() => hceApi.descargarConsultaPdf(consultaId).catch((e: any) => toast.error(e.message))}
                    className="px-3 py-2 border rounded-lg text-sm flex items-center gap-1 hover:bg-gray-50"
                  >
                    <FileDown size={14} /> Descargar HC
                  </button>
                  <button
                    onClick={() => setShowCertificado(true)}
                    className="px-3 py-2 border rounded-lg text-sm flex items-center gap-1 hover:bg-gray-50"
                  >
                    <FileText size={14} /> Certificado
                  </button>
                  <button
                    onClick={() => setShowDerivacion(true)}
                    className="px-3 py-2 border rounded-lg text-sm flex items-center gap-1 hover:bg-gray-50"
                  >
                    <Share2 size={14} /> Derivar
                  </button>
                  <button
                    onClick={() => setShowAlta(true)}
                    className="px-3 py-2 border border-red-200 text-red-600 rounded-lg text-sm flex items-center gap-1 hover:bg-red-50"
                  >
                    <UserMinus size={14} /> Alta
                  </button>
                  {esOptometria && informeOptometria && (
                    <button
                      onClick={() => hceApi.descargarDevolucionPdf(consultaId).catch((e: any) => toast.error(e.message))}
                      className="px-3 py-2 bg-primary-600 text-white rounded-lg text-sm flex items-center gap-1 hover:bg-primary-700"
                    >
                      <FileDown size={14} /> Devolución de resultados
                    </button>
                  )}
                </>
              )}
            </div>
            {!puedeGestionar ? (
              <div className="flex items-center gap-2 text-amber-600 text-sm">
                <AlertTriangle size={16} />
                Solo se pueden atender citas del día de hoy ({todayStr()})
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {esOptometria && estado === 'EN_ATENCION' && !firmada && (
                  <button
                    onClick={() => setShowObsDevolucion(true)}
                    className={`px-3 py-2 border rounded-lg text-sm flex items-center gap-1 hover:bg-gray-50 ${
                      String(informeOptometria?.recomendaciones || '').trim() ? '' : 'border-amber-300 text-amber-700 bg-amber-50'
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
                      const errorConsulta = validarConsulta();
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
                    className="flex items-center gap-2 rounded-lg bg-green-700 px-4 py-2 text-sm font-medium text-white hover:bg-green-800"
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

function AntecedentesPanel({
  pacienteId,
  antecedentes,
  editable,
  onChanged,
}: {
  pacienteId?: string;
  antecedentes: any[];
  editable?: boolean;
  onChanged: () => void;
}) {
  const [form, setForm] = useState({
    ambito: 'PERSONAL' as 'PERSONAL' | 'FAMILIAR',
    categoria: 'ENFERMEDAD',
    descripcion: '',
    parentesco: '',
    observacion: '',
  });
  const [saving, setSaving] = useState(false);

  const categorias = form.ambito === 'FAMILIAR'
    ? ['ENFERMEDAD', 'CARDIACA', 'DIABETES', 'HIPERTENSION', 'CANCER', 'MENTAL', 'OTRO']
    : ['ENFERMEDAD', 'QUIRURGICO', 'TRAUMATICO', 'ALERGIA', 'MEDICAMENTO', 'HABITO', 'OTRO'];

  // Los registros antiguos solo guardaban `tipo` (FAMILIAR/PERSONAL); `ambito` quedó
  // con el valor por defecto. Se usa `tipo` como respaldo para clasificarlos bien.
  const esFamiliar = (a: any) => a?.ambito === 'FAMILIAR' || a?.tipo === 'FAMILIAR';
  const personales = antecedentes.filter((a) => !esFamiliar(a));
  const familiares = antecedentes.filter((a) => esFamiliar(a));

  const agregar = async () => {
    if (!pacienteId || !form.descripcion.trim()) {
      toast.error('Escriba la descripción del antecedente');
      return;
    }
    setSaving(true);
    try {
      await hceApi.addAntecedente(pacienteId, {
        ambito: form.ambito,
        categoria: form.categoria,
        descripcion: form.descripcion.trim(),
        parentesco: form.ambito === 'FAMILIAR' ? form.parentesco.trim() || undefined : undefined,
        observacion: form.observacion.trim() || undefined,
      });
      toast.success('Antecedente agregado al historial clínico');
      setForm({ ...form, descripcion: '', parentesco: '', observacion: '' });
      onChanged();
    } catch (e: any) {
      toast.error(e.message || 'No se pudo agregar el antecedente');
    } finally {
      setSaving(false);
    }
  };

  const lista = (items: any[], titulo: string, color: string) => (
    <div>
      <p className="text-xs font-semibold text-gray-600 mb-1">{titulo}</p>
      {items.length === 0 ? (
        <p className="text-xs text-gray-500">Sin antecedentes {titulo.toLowerCase()}{editable ? '. Puedes registrarlos en esta sección.' : '.'}</p>
      ) : (
        <div className="space-y-1">
          {items.map((a) => (
            <div key={a.id} className="flex items-start gap-2 bg-gray-50 rounded-lg p-2 text-sm">
              <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${color}`}>{a.categoria || a.tipo}</span>
              <span className="flex-1">
                {a.descripcion}
                {a.parentesco && <span className="text-xs text-gray-500"> — {a.parentesco}</span>}
                {a.observacion && <span className="block text-[11px] text-gray-400">{a.observacion}</span>}
              </span>
              {a.fecha && <span className="text-[10px] text-gray-400">{new Date(a.fecha).toLocaleDateString('es-EC')}</span>}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-3">
      {lista(personales, 'Personales', 'bg-orange-50 text-orange-700')}
      {lista(familiares, 'Familiares', 'bg-purple-50 text-purple-700')}

      {editable && (
        <div className="border-t pt-3 space-y-2">
          <p className="text-xs font-semibold text-gray-600">Agregar antecedente</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={form.ambito}
              onChange={(e) => {
                const ambito = e.target.value as 'PERSONAL' | 'FAMILIAR';
                setForm({ ...form, ambito, categoria: 'ENFERMEDAD' });
              }}
              className="border rounded-lg px-3 py-2 text-sm"
            >
              <option value="PERSONAL">Personal</option>
              <option value="FAMILIAR">Familiar</option>
            </select>
            <select
              value={form.categoria}
              onChange={(e) => setForm({ ...form, categoria: e.target.value })}
              className="border rounded-lg px-3 py-2 text-sm"
            >
              {categorias.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {form.ambito === 'FAMILIAR' ? (
              <TextoInput
                value={form.parentesco}
                onChange={(e) => setForm({ ...form, parentesco: e.target.value })}
                placeholder="Parentesco (madre, padre...)"
                className="border rounded-lg px-3 py-2 text-sm"
              />
            ) : (
              <TextoInput
                value={form.observacion}
                onChange={(e) => setForm({ ...form, observacion: e.target.value })}
                placeholder="Observación (opcional)"
                className="border rounded-lg px-3 py-2 text-sm"
              />
            )}
          </div>
          <div className="flex gap-2">
            <TextoInput
              value={form.descripcion}
              onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
              placeholder="Descripción del antecedente"
              className="flex-1 border rounded-lg px-3 py-2 text-sm"
            />
            <button
              onClick={agregar}
              disabled={saving}
              className="px-3 py-2 bg-green-600 text-white text-sm rounded-lg flex items-center gap-1 disabled:opacity-50"
            >
              <Plus size={14} /> {saving ? 'Guardando...' : 'Agregar'}
            </button>
          </div>
          {form.ambito === 'FAMILIAR' && (
            <TextoInput
              value={form.observacion}
              onChange={(e) => setForm({ ...form, observacion: e.target.value })}
              placeholder="Observación (opcional)"
              className="w-full border rounded-lg px-3 py-2 text-sm"
            />
          )}
        </div>
      )}
    </div>
  );
}

function AlergiasPanel({
  pacienteId,
  alergias,
  editable,
  onChanged,
}: {
  pacienteId?: string;
  alergias: any[];
  editable: boolean;
  onChanged: () => void;
}) {
  const [form, setForm] = useState({ tipo: 'MEDICAMENTO', descripcion: '', gravedad: 'MODERADA' });
  const [saving, setSaving] = useState(false);
  const activas = alergias.filter((a) => a?.activa !== false);

  const agregar = async () => {
    if (!pacienteId || !form.descripcion.trim()) {
      toast.error('Escriba la alergia');
      return;
    }
    setSaving(true);
    try {
      await hceApi.addAlergia(pacienteId, { ...form, descripcion: form.descripcion.trim() });
      setForm({ ...form, descripcion: '' });
      await onChanged();
      toast.success('Alergia registrada');
    } catch (e: any) {
      toast.error(e.message || 'No se pudo registrar la alergia');
    } finally {
      setSaving(false);
    }
  };

  const eliminar = async (id: string) => {
    try {
      await hceApi.removeAlergia(id);
      await onChanged();
      toast.success('Alergia eliminada');
    } catch (e: any) {
      toast.error(e.message || 'No se pudo eliminar la alergia');
    }
  };

  return (
    <div className="space-y-3">
      {activas.length === 0 ? (
        <p className="text-sm text-gray-500">Sin alergias registradas{editable ? '. Si el paciente refiere alguna, agrégala aquí.' : '.'}</p>
      ) : (
        <div className="space-y-2">
          {activas.map((a: any, index: number) => (
            <div key={a.id || index} className="flex items-center gap-2 rounded-lg border bg-orange-50/50 p-2 text-sm">
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                a.gravedad === 'GRAVE'
                  ? 'bg-red-100 text-red-700'
                  : a.gravedad === 'LEVE'
                    ? 'bg-green-100 text-green-700'
                    : 'bg-amber-100 text-amber-700'
              }`}>
                {a.gravedad || 'MODERADA'}
              </span>
              <span className="text-[10px] text-gray-500">{a.tipo || 'OTRA'}</span>
              <span className="flex-1">{a.descripcion}</span>
              {editable && a.id && (
                <button type="button" onClick={() => eliminar(a.id)} title="Eliminar alergia">
                  <Trash2 size={14} className="text-red-500" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {editable && (
        <div className="grid gap-2 border-t pt-3 sm:grid-cols-[160px_160px_1fr_auto]">
          <select
            value={form.tipo}
            onChange={(e) => setForm({ ...form, tipo: e.target.value })}
            className="border rounded-lg px-3 py-2 text-sm"
          >
            <option value="MEDICAMENTO">Medicamento</option>
            <option value="ALIMENTO">Alimento</option>
            <option value="AMBIENTAL">Ambiental</option>
            <option value="OTRA">Otra</option>
          </select>
          <select
            value={form.gravedad}
            onChange={(e) => setForm({ ...form, gravedad: e.target.value })}
            className="border rounded-lg px-3 py-2 text-sm"
          >
            <option value="LEVE">Leve</option>
            <option value="MODERADA">Moderada</option>
            <option value="GRAVE">Grave</option>
          </select>
          <TextoInput
            value={form.descripcion}
            onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
            placeholder="Descripción de la alergia"
            className="border rounded-lg px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={agregar}
            disabled={saving}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-green-600 px-3 py-2 text-sm text-white disabled:opacity-50"
          >
            <Plus size={14} /> {saving ? 'Guardando...' : 'Agregar'}
          </button>
        </div>
      )}
    </div>
  );
}

function ConsentimientosPanel({
  consultaId,
  consentimientos,
  editable,
  onChanged,
}: {
  consultaId: string | null;
  consentimientos: any[];
  editable: boolean;
  onChanged: (items: any[]) => void;
}) {
  const [form, setForm] = useState({ tipo: 'INFORMADO', titulo: '', firmado: false });
  const [saving, setSaving] = useState(false);

  const agregar = async () => {
    if (!consultaId) {
      toast.error('Inicie la atención para registrar consentimientos');
      return;
    }
    if (!form.titulo.trim()) {
      toast.error('Escriba el título del consentimiento');
      return;
    }
    setSaving(true);
    try {
      const creado = await hceApi.addConsentimiento(consultaId, {
        ...form,
        titulo: form.titulo.trim(),
      });
      onChanged([...consentimientos, creado]);
      setForm({ ...form, titulo: '', firmado: false });
      toast.success('Consentimiento registrado');
    } catch (e: any) {
      toast.error(e.message || 'No se pudo registrar el consentimiento');
    } finally {
      setSaving(false);
    }
  };

  const eliminar = async (id: string) => {
    try {
      await hceApi.removeConsentimiento(id);
      onChanged(consentimientos.filter((c) => c.id !== id));
      toast.success('Consentimiento eliminado');
    } catch (e: any) {
      toast.error(e.message || 'No se pudo eliminar el consentimiento');
    }
  };

  if (!consultaId) {
    return <p className="text-sm text-gray-400">Inicie la atención para registrar consentimientos.</p>;
  }

  return (
    <div className="space-y-3">
      {consentimientos.length === 0 ? (
        <p className="text-sm text-gray-400">Sin consentimientos registrados</p>
      ) : (
        <div className="space-y-2">
          {consentimientos.map((consentimiento) => (
            <div key={consentimiento.id} className="flex items-center gap-2 rounded-lg border bg-gray-50 p-2 text-sm">
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                consentimiento.firmado ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'
              }`}>
                {consentimiento.firmado ? 'Firmado' : 'Pendiente'}
              </span>
              <span className="text-[10px] text-gray-500">{consentimiento.tipo}</span>
              <span className="flex-1">{consentimiento.titulo}</span>
              {consentimiento.fechaFirma && (
                <span className="text-[10px] text-gray-400">
                  {new Date(consentimiento.fechaFirma).toLocaleDateString('es-EC')}
                </span>
              )}
              {editable && (
                <button type="button" onClick={() => eliminar(consentimiento.id)} title="Eliminar consentimiento">
                  <Trash2 size={14} className="text-red-500" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {editable && (
        <div className="grid gap-2 border-t pt-3 sm:grid-cols-[180px_1fr_auto_auto] sm:items-center">
          <select
            value={form.tipo}
            onChange={(e) => setForm({ ...form, tipo: e.target.value })}
            className="border rounded-lg px-3 py-2 text-sm"
          >
            <option value="INFORMADO">Consentimiento informado</option>
            <option value="PROCEDIMIENTO">Procedimiento</option>
            <option value="DATOS">Tratamiento de datos</option>
            <option value="OTRO">Otro</option>
          </select>
          <TextoInput
            value={form.titulo}
            onChange={(e) => setForm({ ...form, titulo: e.target.value })}
            placeholder="Título del consentimiento"
            className="border rounded-lg px-3 py-2 text-sm"
          />
          <label className="flex items-center gap-1 text-xs text-gray-600">
            <input
              type="checkbox"
              checked={form.firmado}
              onChange={(e) => setForm({ ...form, firmado: e.target.checked })}
            />
            Firmado
          </label>
          <button
            type="button"
            onClick={agregar}
            disabled={saving}
            className="inline-flex items-center justify-center gap-1 rounded-lg bg-green-600 px-3 py-2 text-sm text-white disabled:opacity-50"
          >
            <Plus size={14} /> {saving ? 'Guardando...' : 'Agregar'}
          </button>
        </div>
      )}
    </div>
  );
}
