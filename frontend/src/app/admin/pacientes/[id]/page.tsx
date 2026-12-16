'use client';

import { Suspense, useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { pacientesApi, auditoriaApi, hceApi } from '@/lib/api-client';
import { ROUTES } from '@/lib/routes';
import type { InasistenciaPaciente, Paciente } from '@/types/api';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { cantidadConUnidad, cn, etiquetaDatoPaciente, etiquetaEstadoCita, formatDate, getEstadoCitaColor } from '@/lib/utils';
import { toast } from 'sonner';
import {
  ArrowLeft, User, Phone, Stethoscope, Calendar, FileText,
  AlertTriangle, CheckCircle, Edit, XCircle,
} from 'lucide-react';
import { EditPacienteModal } from './components/EditPacienteModal';
import { InasistenciasPaciente } from './components/InasistenciasPaciente';
import { TextoArea } from '@/components/forms/CampoConContador';
import { TablasTrazabilidadHce } from '@/components/hce/TablasTrazabilidadHce';
import { HistorialConsultas } from '@/app/admin/hce/components/HistorialConsultas';
import type { ConsultaHCE } from '@/app/admin/hce/components/consulta-hce';
import { useAuth } from '@/lib/auth-context';

interface PacienteDetalle extends Paciente {
  citas?: any[];
  [key: string]: any;
}

type HistorialHce = { consultasHCE?: ConsultaHCE[]; datosClinicosOcultos?: boolean };

function calcEdad(fechaNac?: string) {
  if (!fechaNac) return '-';
  const nac = new Date(fechaNac);
  const hoy = new Date();
  let edad = hoy.getFullYear() - nac.getFullYear();
  const m = hoy.getMonth() - nac.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--;
  return cantidadConUnidad(edad, 'año', 'años');
}

function CargandoPaciente() {
  return (
    <div role="status" className="flex h-64 items-center justify-center">
      <span className="sr-only">Cargando ficha del paciente</span>
      <div aria-hidden="true" className="h-8 w-8 rounded-full border-b-2 border-primary-600 motion-safe:animate-spin" />
    </div>
  );
}

export default function PacienteDetallePage() {
  const { id } = useParams<{ id: string }>();
  return (
    <Suspense fallback={<CargandoPaciente />}>
      <FichaPacienteDetalle key={id} id={id} />
    </Suspense>
  );
}

function FichaPacienteDetalle({ id }: { id: string }) {
  const seccionSolicitada = useSearchParams().get('tab');
  const { user, hasPermission } = useAuth();

  const [data, setData] = useState<PacienteDetalle | null>(null);
  const [loading, setLoading] = useState(true);
  const [auditoria, setAuditoria] = useState<any[]>([]);
  const [showEdit, setShowEdit] = useState(false);
  const [inasistencias, setInasistencias] = useState<InasistenciaPaciente[]>([]);
  const [cancelModal, setCancelModal] = useState<{ open: boolean; especialidad: string; contador: number } | null>(null);
  const [cancelMotivo, setCancelMotivo] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [historialHce, setHistorialHce] = useState<HistorialHce | null>(null);

  const loadData = useCallback(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      pacientesApi.getById(id),
      pacientesApi.getInasistencias(id).catch(() => []),
      hceApi.getHistorialPaciente(id).catch(() => null),
      auditoriaApi.listar({ entidad: 'Paciente', accion: '', pagina: 1, limite: 50 }).catch(() => ({ items: [] })),
    ])
      .then(([paciente, inasist, hce, aud]) => {
        setData(paciente as PacienteDetalle);
        setInasistencias(Array.isArray(inasist) ? inasist : []);
        const respuesta = hce as unknown as HistorialHce | ConsultaHCE[] | null;
        setHistorialHce(Array.isArray(respuesta) ? { consultasHCE: respuesta } : respuesta);
        const items = (aud?.items ?? []).filter((it: any) => it.entidadId === id);
        setAuditoria(items);
      })
      .catch((e: any) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleCancelarProtocolo = async () => {
    if (!cancelModal || !cancelMotivo.trim()) return;
    setCancelling(true);
    try {
      await pacientesApi.cancelarProtocolo(id, cancelModal.especialidad, cancelMotivo);
      toast.success(`Protocolo de ${cancelModal.especialidad} cancelado`);
      setCancelModal(null);
      setCancelMotivo('');
      loadData();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setCancelling(false);
    }
  };

  if (loading) return <CargandoPaciente />;

  if (!data) {
    return (
      <div className="space-y-4">
        <Link href="/admin/pacientes" className="inline-flex items-center gap-1 text-sm text-primary-600">
          <ArrowLeft size={14} /> Volver a pacientes
        </Link>
        <Card className="p-8 text-center text-neutral-500">No se encontró el paciente solicitado.</Card>
      </div>
    );
  }

  const p = data;
  const fichaHref = `${ROUTES.admin.pacientes}/${encodeURIComponent(id)}`;
  const citas = p.citas ?? [];
  const consultasHCE = historialHce?.consultasHCE ?? [];
  const secciones = [
    { clave: 'datos', etiqueta: 'Datos' },
    { clave: 'antecedentes', etiqueta: 'Antecedentes' },
    { clave: 'historial', etiqueta: `Historial (${citas.length})` },
    { clave: 'progreso', etiqueta: 'Progreso' },
    { clave: 'auditoria', etiqueta: `Auditoría (${auditoria.length})` },
    { clave: 'hce', etiqueta: historialHce && !historialHce.datosClinicosOcultos ? `HCE (${consultasHCE.length})` : 'HCE' },
  ];
  const tab = secciones.find(({ clave }) => clave === seccionSolicitada)?.clave ?? 'datos';
  const puedeCancelar = ['ADMIN', 'ADMISION_PRINCIPAL', 'ADMISION'].some((rol) => user?.rol === rol || user?.roles?.includes(rol))
    && hasPermission('cancelar_cita');
  const nombreCompleto = `${p.primerNombre || p.nombres || ''} ${p.segundoNombre || ''} ${p.primerApellido || p.apellidos || ''} ${p.segundoApellido || ''}`.trim();

  return (
    <div className="space-y-6">
      <PageHeader
        title={nombreCompleto}
         description={`${p.numeroIdentificacion || ''}${p.tipoSeguro ? ` · ${etiquetaDatoPaciente(p.tipoSeguro)}` : ''}`}
        actions={
          <div className="flex gap-2">
            <Button variant="secondary" icon={<Edit size={16} />} onClick={() => setShowEdit(true)}>
              Editar
            </Button>
            <Link href="/admin/pacientes">
              <Button variant="secondary" icon={<ArrowLeft size={16} />}>Volver</Button>
            </Link>
          </div>
        }
      />

      <nav aria-label="Secciones del paciente" className="flex w-fit max-w-full flex-wrap gap-1 rounded-lg bg-white/60 p-0.5">
        {secciones.map(({ clave, etiqueta }) => (
          <Link
            key={clave}
            href={clave === 'datos' ? fichaHref : `${fichaHref}?tab=${clave}`}
            scroll={false}
            aria-current={tab === clave ? 'page' : undefined}
            className={cn(
              'inline-flex min-h-8 items-center rounded-md px-3 py-1.5 text-sm font-medium focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-800 sm:px-5',
              tab === clave ? 'bg-primary-800 text-white shadow-sm' : 'text-neutral-700 hover:bg-neutral-100',
            )}
          >
            {etiqueta}
          </Link>
        ))}
      </nav>

      {tab === 'datos' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-4 space-y-2">
            <h3 className="font-semibold flex items-center gap-2"><User size={16} /> Datos personales</h3>
            <Row k="Nombres" v={nombreCompleto || `${p.nombres || ''} ${p.apellidos || ''}`} />
             <Row k="Identificación" v={`${etiquetaDatoPaciente(p.tipoIdentificacion)} ${p.numeroIdentificacion}`} />
             <Row k="Género" v={etiquetaDatoPaciente(p.genero)} />
            <Row k="Fecha de nacimiento" v={p.fechaNacimiento ? formatDate(p.fechaNacimiento) : '-'} />
            <Row k="Edad" v={calcEdad(p.fechaNacimiento)} />
             <Row k="Estado civil" v={etiquetaDatoPaciente(p.estadoCivil)} />
          </Card>

          <Card className="p-4 space-y-2">
            <h3 className="font-semibold flex items-center gap-2"><Phone size={16} /> Contacto</h3>
            <Row k="Teléfono" v={p.telefono} />
            <Row k="Teléfono secundario" v={p.telefonoSecundario} />
            <Row k="Dirección" v={p.direccion} />
          </Card>

          <Card className="p-4 space-y-2">
            <h3 className="font-semibold flex items-center gap-2"><Stethoscope size={16} /> Información médica</h3>
             <Row k="Grupo sanguíneo" v={etiquetaDatoPaciente(p.grupoSanguineo)} />
            <Row k="Tipo seguro" v={p.tipoSeguro} />
            <Row k="Convenio" v={p.nombreConvenio || '-'} />
          </Card>

          <Card className="p-4 space-y-2">
            <h3 className="font-semibold flex items-center gap-2"><AlertTriangle size={16} /> Emergencia</h3>
            <Row k="Contacto" v={p.emergenciaNombre} />
            <Row k="Teléfono" v={p.emergenciaTelefono} />
            <Row k="Parentesco" v={p.emergenciaParentesco} />
          </Card>

          <Card className="p-4 space-y-2">
            <h3 className="font-semibold flex items-center gap-2"><FileText size={16} /> Laboral</h3>
            <Row k="Empresa" v={p.laboralEmpresa} />
            <Row k="Cargo" v={p.laboralCargo} />
            <Row k="Dirección" v={p.laboralDireccion} />
            <Row k="Teléfono" v={p.laboralTelefono} />
          </Card>

          <Card className="p-4 space-y-2">
            <h3 className="font-semibold flex items-center gap-2"><CheckCircle size={16} /> Estado</h3>
            <div className="flex items-baseline gap-3 text-sm">
              <span className="text-xs text-neutral-500 min-w-[140px]">Estado</span>
              <span className={cn('inline-block px-2 py-0.5 rounded-full text-xs font-medium', p.bloqueado ? 'bg-danger-100 text-danger-800' : 'bg-success-100 text-success-800')}>
                {p.bloqueado ? 'Bloqueado' : 'Activo'}
              </span>
            </div>
            {p.bloqueado && <Row k="Motivo" v={p.motivoBloqueo} />}
          </Card>
        </div>
      )}

      {tab === 'antecedentes' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="p-4">
            <h3 className="font-semibold text-neutral-900 mb-3">Alergias</h3>
            {p.alergias && (typeof p.alergias === 'string' ? p.alergias : Array.isArray(p.alergias) ? p.alergias : []).length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {(typeof p.alergias === 'string' ? p.alergias.split(',').map((s: string) => s.trim()).filter(Boolean) : Array.isArray(p.alergias) ? p.alergias : []).map((a: string, i: number) => (
                  <span key={i} className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-orange-50 text-orange-700 ring-1 ring-orange-200">
                    {a}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-neutral-500">Sin alergias registradas</p>
            )}
          </Card>

          <Card className="p-4">
             <h3 className="font-semibold text-neutral-900 mb-3">Enfermedades preexistentes</h3>
            {p.enfermedadesPreexistentes && (typeof p.enfermedadesPreexistentes === 'string' ? p.enfermedadesPreexistentes : Array.isArray(p.enfermedadesPreexistentes) ? p.enfermedadesPreexistentes : []).length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {(typeof p.enfermedadesPreexistentes === 'string' ? p.enfermedadesPreexistentes.split(',').map((s: string) => s.trim()).filter(Boolean) : Array.isArray(p.enfermedadesPreexistentes) ? p.enfermedadesPreexistentes : []).map((e: string, i: number) => (
                  <span key={i} className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-danger-50 text-danger-700 ring-1 ring-danger-200">
                    {e}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-neutral-500">Sin enfermedades preexistentes registradas</p>
            )}
          </Card>
        </div>
      )}

      {tab === 'historial' && (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-neutral-500 border-b bg-neutral-50">
                  <th className="p-3 font-medium">Fecha</th>
                  <th className="p-3 font-medium">Hora</th>
                  <th className="p-3 font-medium">Especialidad</th>
                  <th className="p-3 font-medium">Estado</th>
                  <th className="p-3 font-medium">Especialista</th>
                </tr>
              </thead>
              <tbody>
                {citas.map((c: any) => (
                  <tr key={c.id} className="border-b last:border-0 hover:bg-neutral-50">
                    <td className="p-3">{c.fecha ? formatDate(c.fecha) : '-'}</td>
                    <td className="p-3">{c.horaInicio ? `${c.horaInicio.slice(0, 5)} - ${c.horaFin ? c.horaFin.slice(0, 5) : ''}` : '-'}</td>
                    <td className="p-3">{c.especialidad || '-'}</td>
                    <td className="p-3">
                      <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', getEstadoCitaColor(c.estado))}>
                         {etiquetaEstadoCita(c.estado)}
                      </span>
                    </td>
                    <td className="p-3">{c.especialista ? `${c.especialista.nombres || ''} ${c.especialista.apellidos || ''}` : '-'}</td>
                  </tr>
                ))}
                {citas.length === 0 && (
                  <tr><td colSpan={5} className="p-8 text-center text-neutral-500">Sin citas registradas</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'progreso' && (
        <InasistenciasPaciente inasistencias={inasistencias} puedeCancelar={puedeCancelar}
          onCancelar={({ especialidad, contador }) => setCancelModal({ open: true, especialidad, contador })} />
      )}

      {tab === 'auditoria' && (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-neutral-500 border-b bg-neutral-50">
                  <th className="p-3 font-medium">Fecha</th>
                  <th className="p-3 font-medium">Acción</th>
                  <th className="p-3 font-medium">Usuario</th>
                  <th className="p-3 font-medium">Motivo</th>
                  <th className="p-3 font-medium">Entidad</th>
                </tr>
              </thead>
              <tbody>
                {auditoria.map((it, idx) => (
                  <tr key={it.id || idx} className="border-b last:border-0 hover:bg-neutral-50">
                    <td className="p-3 text-neutral-600">{new Date(it.createdAt).toLocaleString('es-EC')}</td>
                    <td className="p-3 font-medium">{it.accion}</td>
                    <td className="p-3">{it.usuario?.email || it.usuarioId || '-'}</td>
                    <td className="p-3 text-neutral-500">{it.motivo || '-'}</td>
                    <td className="p-3"><Badge variant="info">{it.entidad}</Badge></td>
                  </tr>
                ))}
                {auditoria.length === 0 && (
                  <tr><td colSpan={5} className="p-8 text-center text-neutral-500">Sin eventos de auditoría</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {tab === 'hce' && (
        <div className="min-w-0 space-y-3 text-neutral-950">
          {!historialHce ? (
            <Card className="flex flex-wrap items-center gap-2 p-4 text-sm">
              <p role="alert">No se pudo cargar el historial clínico.</p>
              <button
                type="button"
                onClick={loadData}
                className="min-h-7 font-semibold text-primary-900 underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary-800"
              >
                Reintentar
              </button>
            </Card>
          ) : historialHce.datosClinicosOcultos ? (
            <Card className="p-4 text-sm">Su perfil no tiene acceso al contenido de las consultas clínicas.</Card>
          ) : (
            <HistorialConsultas consultas={consultasHCE} pacienteId={id} />
          )}
          <Card className="overflow-hidden p-0">
            <TablasTrazabilidadHce pacienteId={id} />
          </Card>
        </div>
      )}

      {showEdit && <EditPacienteModal paciente={data} onClose={() => setShowEdit(false)} onSaved={loadData} />}

      {cancelModal?.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 p-6">
            <div className="text-center mb-6">
              <div className="w-12 h-12 bg-danger-100 rounded-full flex items-center justify-center mx-auto mb-3">
                <XCircle className="w-6 h-6 text-danger-600" />
              </div>
               <h2 className="text-lg font-bold text-neutral-900">Cancelar protocolo</h2>
              <p className="text-sm text-neutral-500 mt-1">
                Cancelar protocolo de <strong>{cancelModal.especialidad}</strong> ({cancelModal.contador} de 3 inasistencias). Se cancelarán todas las citas futuras de esta especialidad.
              </p>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Motivo</label>
                <TextoArea
                  value={cancelMotivo}
                  onChange={(e) => setCancelMotivo(e.target.value)}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  rows={3}
                  placeholder="Describa el motivo de la cancelación del protocolo"
                />
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => { setCancelModal(null); setCancelMotivo(''); }}
                  disabled={cancelling}
                  className="flex-1 px-4 py-2 border rounded-lg text-sm text-neutral-700 hover:bg-neutral-50 disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCancelarProtocolo}
                  disabled={cancelling || !cancelMotivo.trim()}
                  className="flex-1 px-4 py-2 bg-danger-600 text-white rounded-lg text-sm hover:bg-danger-700 disabled:opacity-50"
                >
                  {cancelling ? 'Procesando...' : 'Confirmar Cancelación'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: any }) {
  return (
    <div className="flex items-baseline gap-3 text-sm">
      <span className="text-xs text-neutral-500 min-w-[140px]">{k}</span>
      <span className="font-medium text-neutral-900 wrap-break-word">{v || '-'}</span>
    </div>
  );
}
