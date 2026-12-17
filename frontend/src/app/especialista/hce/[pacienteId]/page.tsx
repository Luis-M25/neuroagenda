'use client';

import { useEffect, useRef, useState } from 'react'; import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { hceApi } from '@/lib/api-client';
import { ROUTES } from '@/lib/routes';
import { cantidadConUnidad, cn, etiquetaDatoPaciente } from '@/lib/utils'; import { nombreVisible } from '@/lib/nombres-persona';
import { toast } from 'sonner';
import {
  ArrowLeft, User, Calendar, Clock, Activity, FileText,
  Stethoscope, ChevronRight, Download, Eye,
} from 'lucide-react';
import OptometriaInformeForm from '@/components/hce/OptometriaInformeForm';
import { HistorialClinicoResumen } from '@/components/hce/HistorialClinicoResumen';
import { OcupacionEscolaridadForm } from '@/components/hce/OcupacionEscolaridadForm';
import { ActividadFuncionalUnificadaForm } from '@/components/hce/ActividadFuncionalUnificadaForm';
import { SeccionHce as ModuleCard } from '@/components/hce/SeccionHce';

function calcEdad(fecha: string) {
  const hoy = new Date();
  const nac = new Date(fecha);
  let edad = hoy.getFullYear() - nac.getFullYear();
  const m = hoy.getMonth() - nac.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--;
  return cantidadConUnidad(edad, 'año', 'años');
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('es-EC', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

export default function EspecialistaHcePacientePage() {
  const { pacienteId } = useParams<{ pacienteId: string }>();
  const [paciente, setPaciente] = useState<any>(null);
  const [consultas, setConsultas] = useState<any[]>([]);
  const [modulos, setModulos] = useState<any[] | null>(null);
  const [version, setVersion] = useState<'ADULTO' | 'NIÑO'>('ADULTO');
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const modulesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    hceApi.getHistorialPaciente(pacienteId as string)
      .then((data: any) => {
        setPaciente({
          nombres: data.nombres,
          apellidos: data.apellidos,
          numeroIdentificacion: data.numeroIdentificacion,
          fechaNacimiento: data.fechaNacimiento,
          grupoSanguineo: data.grupoSanguineo,
          telefono: data.telefono,
          alergias: data.alergias,
          antecedentes: data.antecedentes,
        });
        setConsultas(data.consultasHCE || []);
        const espId = (data.consultasHCE || [])[0]?.especialista?.id;
        if (espId) {
          hceApi.getModulos(espId)
            .then((m: any) => setModulos(Array.isArray(m) ? m : []))
            .catch(() => setModulos([]));
        } else {
          // Sin consultas → sin espId → no hay módulos que mostrar
          setModulos([]);
        }
      })
      .catch((e: any) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, [pacienteId]);

  // modulos === null → todavía cargando o error; [] → especialista sin módulos configurados
  // Solo mostrar el módulo si está explícitamente habilitado en la lista
  const moduloHabilitado = (key: string) =>
    modulos !== null && modulos.some((m: any) => m.modulo === key && m.habilitado);

  const numModulo = (key: string) =>
    moduloHabilitado(key) ? `${ordenModulo(key) + 1}. ` : '';

  const ordenModulo = (key: string) => {
    if (!modulos) return 999;
    const lista = [...modulos]
      .filter((m: any) => m?.habilitado)
      .sort((a: any, b: any) => (a.orden ?? 0) - (b.orden ?? 0));
    const i = lista.findIndex((m: any) => m.modulo === key);
    return i >= 0 ? i : 999;
  };

  useEffect(() => {
    const contenedor = modulesRef.current;
    if (!contenedor) return;
    const hijos = Array.from(contenedor.children) as HTMLElement[];
    hijos
      .filter((h) => h.dataset.orden !== undefined)
      .sort((a, b) => Number(a.dataset.orden) - Number(b.dataset.orden))
      .forEach((hijo) => contenedor.appendChild(hijo));
  }, [modulos, loading]);

  const toggleExpand = (consultaId: string) => {
    const next = new Set(expanded);
    expanded.has(consultaId) ? next.delete(consultaId) : next.add(consultaId);
    setExpanded(next);
  };

  if (loading) return (
    <div className="flex justify-center py-12"><div className="animate-spin h-8 w-8 border-2 border-primary-500 border-t-transparent rounded-full" /></div>
  );

  if (!paciente) return (
    <div className="text-center py-12 text-neutral-500">Paciente no encontrado</div>
  );

  return (
    <div className="space-y-6">
      <Link href={ROUTES.especialista.hce} className="text-sm text-primary-600 hover:text-primary-700 inline-flex items-center gap-1">
        <ArrowLeft size={14} /> Volver a pacientes
      </Link>

      <div className="bg-white rounded-xl border p-5">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-primary-100 flex items-center justify-center text-xl font-bold text-primary-600 shrink-0">
            {paciente.nombres?.[0]}{paciente.apellidos?.[0]}
          </div>
          <div>
            <h1 className="text-xl font-bold">{nombreVisible(paciente)}</h1>
            <p className="text-sm text-neutral-500 mt-0.5">
              {paciente.numeroIdentificacion} · {paciente.fechaNacimiento ? calcEdad(paciente.fechaNacimiento) : ''}
              {paciente.grupoSanguineo ? ` · ${etiquetaDatoPaciente(paciente.grupoSanguineo)}` : ''}
              {paciente.telefono ? ` · ${paciente.telefono}` : ''}
            </p>
          </div>
        </div>
        {paciente.alergias && (
          <div className="mt-3 bg-danger-50 text-danger-700 text-sm rounded-lg p-2.5">
            <strong>Alergias:</strong> {paciente.alergias}
          </div>
        )}
      </div>

      <HistorialClinicoResumen pacienteId={pacienteId as string} />

      {modulos !== null && modulos.some((m: any) => m.habilitado) && (
      <div ref={modulesRef} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <h2 className="font-bold text-neutral-900">Módulos funcionales</h2>
        <ModuleCard
          titulo={`${numModulo('ocupacion_escolaridad')}Historial ocupacional`}
          hidden={!moduloHabilitado('ocupacion_escolaridad')}
          orden={ordenModulo('ocupacion_escolaridad')}
        >
          <OcupacionEscolaridadForm
            pacienteId={pacienteId as string}
            especialidad={consultas.find((c: any) => c.especialista?.especialidad)?.especialista?.especialidad}
          />
        </ModuleCard>
        <ModuleCard
          titulo={`${numModulo('actividad_funcional')}Actividad y funcionalidad`}
          hidden={!moduloHabilitado('actividad_funcional')}
          orden={ordenModulo('actividad_funcional')}
        >
          <ActividadFuncionalUnificadaForm pacienteId={pacienteId as string} />
        </ModuleCard>
      </div>
      )}

      <div className="flex items-center justify-between">
        <h2 className="font-bold text-lg text-neutral-900 flex items-center gap-2">
          <Calendar size={18} className="text-primary-600" />
          Historial de consultas ({consultas.length})
        </h2>
      </div>

      {consultas.length === 0 ? (
        <div className="text-center py-12 text-neutral-500">Sin consultas registradas</div>
      ) : (
        <div className="space-y-3">
          {consultas.map((c: any) => {
            const isExpanded = expanded.has(c.id);
            return (
              <div key={c.id} className="bg-white rounded-xl border overflow-hidden">
                <button
                  onClick={() => toggleExpand(c.id)}
                  className="w-full text-left p-4 hover:bg-neutral-50 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <Clock size={14} className="text-neutral-400 shrink-0" />
                    {c.numeroConsulta && (
                      <span className="px-2 py-0.5 rounded text-xs font-bold bg-primary-100 text-primary-700">
                        Consulta #{String(c.numeroConsulta).padStart(3, '0')}
                      </span>
                    )}
                    <span className="text-sm font-semibold text-neutral-700">{formatDate(c.createdAt)}</span>
                    {c.cita?.horaInicio && (
                      <span className="text-xs text-neutral-500">{c.cita.horaInicio}</span>
                    )}
                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-info-50 text-info-700">
                      {c.especialista?.especialidad || '-'}
                    </span>
                    <span className="text-xs text-neutral-500">{nombreVisible(c.especialista ?? {})}</span>
                    <ChevronRight size={14} className={cn('ml-auto text-neutral-400 transition-transform shrink-0', isExpanded && 'rotate-90')} />
                  </div>
                  {c.motivoConsulta && (
                    <p className="text-sm font-medium text-neutral-800 mt-2">{c.motivoConsulta}</p>
                  )}
                  {!isExpanded && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {c.diagnosticos?.length > 0 && <span className="text-xs bg-info-50 text-info-700 px-1.5 py-0.5 rounded font-medium">{c.diagnosticos.length} diag.</span>}
                      {c.prescripciones?.length > 0 && <span className="text-xs bg-success-50 text-success-700 px-1.5 py-0.5 rounded font-medium">{c.prescripciones.length} presc.</span>}
                      {c.evoluciones?.length > 0 && <span className="text-xs bg-purple-50 text-purple-700 px-1.5 py-0.5 rounded font-medium">{c.evoluciones.length} evol.</span>}
                      {c.pedidos?.length > 0 && <span className="text-xs bg-warning-50 text-warning-700 px-1.5 py-0.5 rounded font-medium">{c.pedidos.length} ped.</span>}
                    </div>
                  )}
                </button><div className="flex justify-end border-t px-2 py-1"><BotonRegistro entidad="ConsultaHCE" id={c.id} titulo={`consulta del ${formatDate(c.createdAt)}`} datos={c} /></div>

                {isExpanded && (
                  <div className="border-t p-4 space-y-4 bg-neutral-50/50">
                    {c.firmada && (
                      <div className="flex gap-2">
                        <button
                          onClick={() => hceApi.descargarConsultaPdf(c.id).catch((e: any) => toast.error(e.message))}
                          className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 bg-success-100 text-success-700 rounded-lg hover:bg-success-200"
                        >
                          <Download size={12} /> HC PDF
                        </button>
                        {c.optometriaInforme && (
                          <button
                            onClick={() => hceApi.descargarDevolucionPdf(c.id).catch((e: any) => toast.error(e.message))}
                            className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 bg-sky-100 text-sky-700 rounded-lg hover:bg-sky-200"
                          >
                            <Download size={12} /> Devolución
                          </button>
                        )}
                      </div>
                    )}
                    {/* Consulta */}
                    <div>
                      <h3 className="text-sm font-semibold text-neutral-700 flex items-center gap-1.5 mb-2"><Stethoscope size={14} className="text-primary-600" />Consulta</h3>
                      {(c.motivoConsulta || c.enfermedadActual || c.evaluacionClinica) ? (
                        <div className="grid grid-cols-2 gap-3 text-sm">
                          {c.motivoConsulta && <div><span className="block text-neutral-500">Motivo</span><span className="text-neutral-900">{c.motivoConsulta}</span></div>}
                          {c.enfermedadActual && <div><span className="block text-neutral-500">Enfermedad actual</span><span className="text-neutral-900">{c.enfermedadActual}</span></div>}
                          {c.evaluacionClinica && <div><span className="block text-neutral-500">Evaluación</span><span className="whitespace-pre-wrap text-neutral-900">{c.evaluacionClinica}</span></div>}
                         </div>
                      ) : <p className="text-xs text-neutral-400">Sin datos de consulta</p>}
                    </div>

                    {/* Historia Clínica Optometría */}
                    {c.especialista?.especialidad === 'Optometría' && (
                      <div>
                        <h3 className="text-sm font-semibold text-neutral-700 flex items-center gap-1.5 mb-2">
                          <Eye size={14} className="text-primary-600" />Historia clínica de optometría
                        </h3>
                        {c.optometriaInforme ? (
                          <div className="bg-white border rounded-lg p-3">
                            <OptometriaInformeForm consultaId={c.id} editable={false} />
                          </div>
                        ) : <p className="text-xs text-neutral-400">Sin informe de optometría registrado</p>}
                      </div>
                    )}

                    {/* Diagnósticos */}
                    <div>
                      <h3 className="text-sm font-semibold text-neutral-700 flex items-center gap-1.5 mb-2"><Activity size={14} className="text-primary-600" />Diagnósticos</h3>
                      {c.diagnosticos?.length > 0 ? (
                        <div className="space-y-2">
                          {c.diagnosticos.map((d: any) => (
                            <div key={d.id} className="bg-white border rounded-lg p-3 text-sm">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[10px] uppercase font-semibold text-neutral-500 bg-neutral-100 px-1.5 py-0.5 rounded">{d.sistema || 'CIE10'}</span>
                                <span className="font-mono text-xs font-semibold bg-info-50 text-info-700 px-1.5 py-0.5 rounded">{d.codigo || d.codigoCIE10}</span>
                                <span className="text-neutral-900">{d.descripcion}</span>
                                <span className={`ml-auto text-xs px-1.5 py-0.5 rounded ${d.estado === 'PRESUNTIVO' ? 'bg-warning-50 text-warning-700' : 'bg-success-50 text-success-700'}`}>
                                  {d.estado === 'PRESUNTIVO' ? 'Presuntivo' : 'Definitivo'}
                                </span><BotonRegistro entidad="Diagnostico" id={d.id} titulo={`diagnóstico ${d.descripcion}`} datos={d} />
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : <p className="text-xs text-neutral-400">Sin diagnósticos registrados</p>}
                    </div>

                    {/* Prescripciones */}
                    <div>
                      <h3 className="text-sm font-semibold text-neutral-700 flex items-center gap-1.5 mb-2"><FileText size={14} className="text-primary-600" />Prescripciones</h3>
                      {c.prescripciones?.length > 0 ? (
                        <div className="space-y-2">
                          {c.prescripciones.map((p: any) => (
                            <div key={p.id} className="bg-white border rounded-lg p-3 text-sm">
                              <p className="font-semibold text-neutral-900">{p.medicamento}</p><BotonRegistro entidad="Prescripcion" id={p.id} titulo={`prescripción ${p.medicamento}`} datos={p} />
                              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs text-neutral-500">
                                <span>Dosis: {p.dosis}</span>
                                {p.via && <span>Vía: {p.via}</span>}
                                <span>Frecuencia: {p.frecuencia}</span>
                                {p.duracion && <span>Duración: {p.duracion}</span>}
                              </div>
                              {p.indicaciones && <p className="text-xs text-neutral-500 mt-1 italic">{p.indicaciones}</p>}
                            </div>
                          ))}
                        </div>
                      ) : <p className="text-xs text-neutral-400">Sin prescripciones registradas</p>}
                    </div>

                    {/* Evoluciones */}
                    <div>
                      <h3 className="text-sm font-semibold text-neutral-700 flex items-center gap-1.5 mb-2"><Activity size={14} className="text-primary-600" />Evolución</h3>
                      {c.evolucionesOcultas ? (
                        <p className="text-xs text-neutral-500 bg-neutral-100 rounded-lg px-3 py-2">
                          La evolución clínica solo es visible para el especialista titular que la registró, Auditoría y Administración principal.
                        </p>
                      ) : c.evoluciones?.length > 0 ? (
                        <div className="space-y-2">
                          {c.evoluciones.map((ev: any) => {
                            const texto = ev.nota || [ev.subjetivo, ev.objetivo, ev.analisis, ev.plan].filter(Boolean).join('\n');
                            return (
                              <div key={ev.id} className="bg-white border rounded-lg p-3 text-sm space-y-1">
                                <p className="text-neutral-900 whitespace-pre-wrap">{texto || '—'}</p>
                                <p className="text-[10px] text-neutral-400">Registrada: {new Date(ev.createdAt).toLocaleString('es-EC')}</p><BotonRegistro entidad="Evolucion" id={ev.id} titulo={'evolución'} datos={ev} />
                              </div>
                            );
                          })}
                        </div>
                      ) : <p className="text-xs text-neutral-400">Sin evoluciones registradas</p>}
                    </div>

                    {/* Pedidos */}
                    <div>
                      <h3 className="text-sm font-semibold text-neutral-700 flex items-center gap-1.5 mb-2"><FileText size={14} className="text-primary-600" />Pedidos / Órdenes</h3>
                      {c.pedidos?.length > 0 ? (
                        <div className="space-y-2">
                          {c.pedidos.map((p: any) => (
                            <div key={p.id} className="bg-white border rounded-lg p-3 text-sm flex items-center gap-2">
                              <span className="text-xs font-medium bg-info-100 text-info-700 px-2 py-0.5 rounded">{p.tipo}</span>
                              <span className="text-neutral-900">{p.descripcion}</span>
                              {p.urgente && <span className="text-xs font-bold text-danger-600">URGENTE</span>}<BotonRegistro entidad="PedidoExamen" id={p.id} titulo={`pedido ${p.descripcion}`} datos={p} />
                            </div>
                          ))}
                        </div>
                      ) : <p className="text-xs text-neutral-400">Sin pedidos registrados</p>}
                    </div>

                    {/* Signos Vitales */}
                    <div>
                      <h3 className="text-sm font-semibold text-neutral-700 flex items-center gap-1.5 mb-2"><Activity size={14} className="text-primary-600" />Signos Vitales</h3>
                      {c.signosVitales?.length > 0 ? (
                        <div className="space-y-2">
                          {c.signosVitales.map((s: any) => (
                            <div key={s.id} className="bg-white border rounded-lg p-3 text-sm flex flex-wrap gap-x-4 gap-y-1">
                              {s.presionArterial && <span className="text-neutral-700">PA: <strong>{s.presionArterial}</strong></span>}
                              {s.frecuenciaCardiaca && <span className="text-neutral-700">FC: <strong>{s.frecuenciaCardiaca}</strong></span>}
                              {s.temperatura && <span className="text-neutral-700">T°: <strong>{s.temperatura}°C</strong></span>}
                              {s.peso && <span className="text-neutral-700">Peso: <strong>{s.peso}kg</strong></span>}
                              {s.talla && <span className="text-neutral-700">Talla: <strong>{s.talla}cm</strong></span>}
                              {s.imc && <span className="text-neutral-700">IMC: <strong>{s.imc}</strong></span>}
                              {s.dolorEVA != null && <span className="text-neutral-700">Dolor: <strong>{s.dolorEVA}/10</strong></span>}
                              {s.observaciones && <span className="text-neutral-500 text-xs w-full">{s.observaciones}</span>}<BotonRegistro entidad="SignoVital" id={s.id} titulo={'signos vitales'} datos={s} />
                            </div>
                          ))}
                        </div>
                      ) : <p className="text-xs text-neutral-400">Sin signos vitales registrados</p>}
                    </div>

                    {/* Examen Físico */}
                    <div>
                      <h3 className="text-sm font-semibold text-neutral-700 flex items-center gap-1.5 mb-2"><Stethoscope size={14} className="text-primary-600" />Examen Físico</h3>
                      {[['General', c.efEstadoGeneral, c.efObsGeneral], ['Cardiovascular', c.efCardiovascular, c.efObsCardio], ['Respiratorio', c.efRespiratorio, c.efObsResp], ['Abdomen', c.efAbdomen, c.efObsAbdomen], ['Neurológico', c.efNeurologico, c.efObsNeuro], ['Extremidades', c.efExtremidades, c.efObsExtrem], ['Piel', c.efPiel, c.efObsPiel], ['Cabeza/Cuello', c.efCabezaCuello, c.efObsCabeza]].filter(([, estado]) => estado && estado !== 'NO_EVALUADO').length > 0 ? (
                        <div className="grid grid-cols-2 gap-2 text-sm">
                          {[['General', c.efEstadoGeneral, c.efObsGeneral], ['Cardiovascular', c.efCardiovascular, c.efObsCardio], ['Respiratorio', c.efRespiratorio, c.efObsResp], ['Abdomen', c.efAbdomen, c.efObsAbdomen], ['Neurológico', c.efNeurologico, c.efObsNeuro], ['Extremidades', c.efExtremidades, c.efObsExtrem], ['Piel', c.efPiel, c.efObsPiel], ['Cabeza/Cuello', c.efCabezaCuello, c.efObsCabeza]].map(([label, estado, obs]) => (
                            <div key={label as string} className="bg-white border rounded-lg p-2">
                              <span className="text-xs font-medium text-neutral-600">{label}: </span>
                              <span className={`text-xs font-semibold ${estado === 'NORMAL' ? 'text-success-600' : estado === 'ALTERADO' ? 'text-danger-600' : 'text-neutral-400'}`}>{estado || 'NO_EVALUADO'}</span>
                              {obs && <p className="text-xs text-neutral-500 mt-0.5">{obs}</p>}
                            </div>
                          ))}
                        </div>
                      ) : <p className="text-xs text-neutral-400">Sin examen físico registrado</p>}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
