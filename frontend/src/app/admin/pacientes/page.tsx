'use client';
import { coincidePersona } from '@/lib/busqueda-persona';

import { useEffect, useEffectEvent, useState, useCallback, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useCarga } from '@/hooks/useCarga';
import { pacientesApi, citasApi } from '@/lib/api-client';
import { getUser } from '@/lib/auth';
import { cantidadConUnidad, cn, etiquetaDatoPaciente, etiquetaEstadoCita, getSeverityColor, formatDate, getEstadoCitaColor } from '@/lib/utils'; import { confirmar } from '@/components/ui/confirmar';
import { Button } from '@/components/ui/button';
import { DialogoModal } from '@/components/ui/dialogo-modal';
import { PaginaAdminCompacta } from '../components/PaginaAdminCompacta';
import { BuscarFiltro, PanelFiltrosCompacto, SelectorFiltro } from '../components/PanelFiltrosCompacto';
import { accionTabla, MasAccionesTabla } from '../components/MasAccionesTabla';
import { EmptyState } from '@/components/ui/empty-state';
import { toast } from 'sonner';
import { requirePermission } from '@/lib/use-permission';
import { usePacienteForm, TIPOS_IDENTIFICACION, GENEROS, ESTADOS_CIVIL, TIPOS_SEGURO, GRUPOS_SANGUINEOS, FIELD_SECTION } from './hooks/usePacienteForm';
import { ChipsInput } from './components/ChipsInput';
import { FieldInput, FieldSelect, FieldErrorIcon } from './components/CamposPaciente';
import {
  Pencil, X, User, Phone, Stethoscope,
  AlertTriangle, CheckCircle, Eye, FileText, Calendar, AlertCircle,
} from 'lucide-react';
import { PageSkeleton } from '@/components/ui/skeleton';
import { UbicacionSelector } from '@/components/shared/UbicacionSelector';
import { TextoArea, TextoInput } from '@/components/forms/CampoConContador';
import { limiteIdentificacion } from '@/components/forms/limites-texto';
const CONVENIO_OPTS = ['PUBLICA', 'PRIVADA'];

type ProximaCita = { fecha: string; especialidad?: string } | null;

async function cargarPacientes() {
  const [pacientes, citas] = await Promise.all([pacientesApi.getAll(), citasApi.getAll({ estado: 'CONFIRMADA' }).catch(() => [])]);
  const now = new Date().toISOString();
  const proximasCitas: Record<string, ProximaCita> = {};
  for (const p of pacientes) {
    const pacienteCitas = citas
      .filter((c: any) => c.pacienteId === p.id && c.fecha >= now)
      .sort((a: any, b: any) => a.fecha.localeCompare(b.fecha));
    proximasCitas[p.id] = pacienteCitas.length > 0 ? { fecha: pacienteCitas[0].fecha, especialidad: pacienteCitas[0].especialidad } : null;
  }
  return { pacientes: pacientes as any[], proximasCitas };
}

export default function PacientesPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pacienteIdFromUrl = searchParams.get('pacienteId');
  const accionFromUrl = searchParams.get('accion');

  const { datos: listado, cargando, recargar: loadList } = useCarga('pacientes', cargarPacientes, { alError: (e) => toast.error(e.message) });
  const pacientes = listado?.pacientes ?? [];
  const proximasCitas = listado?.proximasCitas ?? {};
  const [search, setSearch] = useState('');
  const [estadoFilter, setEstadoFilter] = useState('TODOS');
  const [citaFilter, setCitaFilter] = useState('TODOS');
  const [section, setSection] = useState(0);
  const [showDetail, setShowDetail] = useState<any>(null);
  const [historial, setHistorial] = useState<any[]>([]);
  const [showInasistencias, setShowInasistencias] = useState<any>(null);
  const [inasistenciasData, setInasistenciasData] = useState<any[]>([]);
  const [bloqueoTarget, setBloqueoTarget] = useState<any | null>(null);
  const [bloqueoMotivo, setBloqueoMotivo] = useState('');
  const [bloqueoEspecialidad, setBloqueoEspecialidad] = useState('');
  const [bloqueoSaving, setBloqueoSaving] = useState(false);
  const idCheckRef = useRef(0);
  const user = getUser();

  const {
    showForm, setShowForm, editingId, form, setForm,
    saving, touched, setTouched, fieldErrors,
    handleChange, handleBlur, validateField,
    openCreate: hookOpenCreate, openEdit: hookOpenEdit, handleSave,
    idChecking, setIdChecking, idError, setIdError,
    saveError, setSaveError,
    setAlergias, setEnfermedades,
    csvToArray, arrayToCsv,
  } = usePacienteForm();

  const checkIdentificacionExists = useCallback(async (numero: string) => {
    if (!numero || editingId) return;
    const seq = ++idCheckRef.current;
    setIdError('');
    setIdChecking(true);
    try {
      const result = await pacientesApi.findByIdentificacion(numero);
      if (seq !== idCheckRef.current) return;
      if (result) setIdError('Ya existe un paciente registrado con esta cédula');
    } catch {
      if (seq === idCheckRef.current) setIdError('');
    } finally {
      if (seq === idCheckRef.current) setIdChecking(false);
    }
  }, [editingId, setIdError, setIdChecking]);

  const calcEdad = (fechaNac?: string) => {
    if (!fechaNac) return '-';
    const nac = new Date(fechaNac);
    const hoy = new Date();
    let edad = hoy.getFullYear() - nac.getFullYear();
    const m = hoy.getMonth() - nac.getMonth();
    if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) edad--;
    return cantidadConUnidad(edad, 'año', 'años');
  };

  const sections = [
    { label: 'Datos personales', icon: User },
    { label: 'Contacto', icon: Phone },
    { label: 'Información médica', icon: Stethoscope },
    { label: 'Emergencia', icon: AlertTriangle },
    { label: 'Laboral', icon: FileText },
  ];

  // Abre la ficha o el formulario que pide la URL (p. ej., desde una notificación).
  const abrirDesdeUrl = useEffectEvent((p: any, accion: string | null) => {
    if (accion === 'editar') return hookOpenEdit(p);
    setShowDetail(p);
    pacientesApi.getHistorial(p.id).then(setHistorial).catch(() => setHistorial([]));
  });

  useEffect(() => {
    if (!pacienteIdFromUrl) return;
    pacientesApi.getById(pacienteIdFromUrl)
      .then((p: any) => abrirDesdeUrl(p, accionFromUrl))
      .catch(() => toast.error('Paciente no encontrado'));
  }, [accionFromUrl, pacienteIdFromUrl]);

  const openCreate = () => {
    if (!requirePermission('crear_paciente')) return;
    setSection(0);
    hookOpenCreate();
  };

  const openEdit = (p: any) => {
    if (!requirePermission('editar_paciente')) return;
    setSection(0);
    hookOpenEdit(p);
  };

  const handleBloquear = (p: any) => {
    setBloqueoTarget(p);
    setBloqueoMotivo('');
    setBloqueoEspecialidad('');
  };

  async function submitBloqueo() {
    if (!bloqueoTarget || !bloqueoMotivo.trim()) return;
    setBloqueoSaving(true);
    try {
      await pacientesApi.bloquear(bloqueoTarget.id, bloqueoMotivo.trim(), bloqueoEspecialidad || undefined);
      toast.success('Paciente bloqueado');
      setBloqueoTarget(null);
      loadList();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBloqueoSaving(false);
    }
  }

  const handleDesbloquear = async (p: any) => {
    if (!await confirmar({ titulo: '¿Desbloquear a este paciente?', mensaje: 'Podrá volver a agendar citas.', confirmar: 'Desbloquear' })) return;
    try {
      await pacientesApi.desbloquear(p.id);
      toast.success('Paciente desbloqueado');
      loadList();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const openDetalle = async (p: any) => {
    try {
      const full = await pacientesApi.getById(p.id);
      setShowDetail(full);
      const h = await pacientesApi.getHistorial(p.id);
      setHistorial(h);
    } catch {
      setShowDetail(p);
      setHistorial([]);
    }
  };

  const openInasistencias = async (p: any) => {
    setShowInasistencias(p);
    try {
      const data = await pacientesApi.getInasistencias(p.id);
      setInasistenciasData(data);
    } catch {
      setInasistenciasData([]);
    }
  };

  const onUbicacionChange = (field: string, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setSaveError(null);
    if (touched[field]) validateField(field, value);
  };

  const onUbicacionBlur = (field: string, value: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    validateField(field, value);
  };

  const onSave = () => handleSave(loadList, (field) => setSection(FIELD_SECTION[field] ?? 0));

  const filtered = pacientes
    .filter((p) => {
      const matchSearch = coincidePersona(p, search) || (p.telefono ?? '').includes(search.trim());
      if (!matchSearch) return false;
      if (estadoFilter === 'ACTIVO' && p.bloqueado) return false;
      if (estadoFilter === 'BLOQUEADO' && !p.bloqueado) return false;
      if (citaFilter === 'CON_CITA' && !proximasCitas[p.id]) return false;
      if (citaFilter === 'SIN_CITA' && proximasCitas[p.id]) return false;
      return true;
    })
    .sort((a, b) => {
      const citaA = proximasCitas[a.id];
      const citaB = proximasCitas[b.id];
      if (!citaA && !citaB) return 0;
      if (!citaA) return 1;
      if (!citaB) return -1;
      return citaA.fecha.localeCompare(citaB.fecha);
    });

  if (cargando && !listado) {
    return <PageSkeleton />;
  }

  return (
    <PaginaAdminCompacta titulo="Pacientes" descripcion="Gestión de pacientes" accion={{ etiqueta: 'Nuevo paciente', onClick: openCreate }}>
      <PanelFiltrosCompacto>
        <div className="grid gap-x-3 gap-y-2 [@container(min-width:19rem)]:grid-cols-2 [@container(min-width:38rem)]:grid-cols-4">
          <BuscarFiltro etiqueta="Buscar paciente" value={search} onChange={setSearch}
            placeholder="Nombre, identificación o teléfono" className="col-span-full [@container(min-width:38rem)]:col-span-2" />
          <SelectorFiltro etiqueta="Estado" value={estadoFilter} onChange={setEstadoFilter}>
            <option value="TODOS">Todos los estados</option>
            <option value="ACTIVO">Activo</option>
            <option value="BLOQUEADO">Bloqueado</option>
          </SelectorFiltro>
          <SelectorFiltro etiqueta="Próxima cita" value={citaFilter} onChange={setCitaFilter}>
            <option value="TODOS">Todas las citas</option>
            <option value="CON_CITA">Con próxima cita</option>
            <option value="SIN_CITA">Sin próxima cita</option>
          </SelectorFiltro>
        </div>
      </PanelFiltrosCompacto>

      <section aria-label="Resultados de pacientes" className="rounded-xl border border-neutral-200 bg-white shadow-sm">
          <table className="responsive-list-table w-full text-sm" role="table" aria-label="Pacientes">
            <colgroup>
              <col className="w-[29%]" />
              <col className="w-[16%]" />
              <col className="w-[20%]" />
              <col className="w-[13%]" />
              <col className="w-[22%]" />
            </colgroup>
            <thead role="rowgroup">
              <tr role="row" className="border-b border-neutral-200 bg-neutral-50 text-left text-neutral-900">
                {['Paciente', 'Teléfono', 'Próxima cita', 'Estado', 'Acciones'].map((columna) => (
                  <th key={columna} scope="col" className="px-3 py-2 text-xs font-semibold first:rounded-tl-xl last:rounded-tr-xl last:text-right">{columna}</th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {filtered.map((p) => (
                <tr role="row" key={p.id} className="border-b border-neutral-100 last:border-0 hover:bg-neutral-50">
                  <td role="cell" data-label="Paciente" data-wide="" className="px-3 py-1.5">
                    <button type="button" onClick={() => router.push(`/admin/pacientes/${p.id}`)} className="text-left font-medium text-neutral-900 hover:underline">
                      {p.nombres} {p.apellidos}
                    </button>
                    <p className="text-xs tabular-nums text-neutral-700">{p.numeroIdentificacion}</p>
                  </td>
                  <td role="cell" data-label="Teléfono" className="px-3 py-1.5 tabular-nums text-neutral-700">{p.telefono || '—'}</td>
                  <td role="cell" data-label="Próxima cita" className="px-3 py-1.5">
                    {proximasCitas[p.id] ? (
                      <span className="text-xs text-neutral-600">{formatDate(proximasCitas[p.id]!.fecha)}</span>
                    ) : (
                      <span className="text-xs text-neutral-400">-</span>
                    )}
                  </td>
                  <td role="cell" data-label="Estado" className="px-3 py-1.5">
                    <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', p.bloqueado ? 'bg-danger-50 text-danger-700 border border-danger-200' : 'bg-success-50 text-success-700 border border-success-200')}>
                      {p.bloqueado ? 'Bloqueado' : 'Activo'}
                    </span>
                  </td>
                  <td role="cell" data-wide="" className="px-3 py-1.5">
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      <Button type="button" variant="outline" size="sm" icon={<Eye size={13} aria-hidden="true" />} className={accionTabla}
                        onClick={() => router.push(`/admin/pacientes/${p.id}`)}>Ver</Button>
                      <Button type="button" variant="outline" size="sm" icon={<Pencil size={13} aria-hidden="true" />} className={accionTabla}
                        onClick={() => openEdit(p)}>Editar</Button>
                      <MasAccionesTabla opciones={[
                        { etiqueta: 'Inasistencias', onClick: () => openInasistencias(p) },
                        p.bloqueado ? { etiqueta: 'Desbloquear', onClick: () => handleDesbloquear(p) }
                          : { etiqueta: 'Bloquear', onClick: () => handleBloquear(p), peligrosa: true },
                      ]} />
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr role="row"><td role="cell" data-wide="" colSpan={5} className="p-4 text-center text-neutral-700">No se encontraron pacientes</td></tr>
              )}
            </tbody>
          </table>
      </section>

      {/* Form Modal */}
      {showForm && (
        <DialogoModal tituloId="paciente-form-titulo" onClose={() => setShowForm(false)} className="max-w-5xl">
            <div className="flex items-center justify-between p-6 border-b">
               <h2 id="paciente-form-titulo" className="text-lg font-bold">{editingId ? 'Editar paciente' : 'Nuevo paciente'}</h2>
              <button type="button" aria-label="Cerrar formulario de paciente" onClick={() => setShowForm(false)} className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
            </div>

            <div className="flex border-b overflow-x-auto">
              {sections.map((s, i) => (
                <button
                  key={s.label}
                  onClick={() => setSection(i)}
                  aria-pressed={section === i}
                  className={cn(
                    'flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 whitespace-nowrap',
                    section === i ? 'border-primary-800 text-primary-800' : 'border-transparent text-neutral-600 hover:text-neutral-700'
                  )}
                >
                  <s.icon size={16} /> {s.label}
                </button>
              ))}
            </div>

            {saveError && (
              <div
                role="alert"
                className="aviso aviso-error mx-6 mt-4 flex items-start gap-2"
              >
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <span>{saveError}</span>
              </div>
            )}

            <form noValidate className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              {section === 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FieldInput
                    label="Primer nombre" required name="primerNombre" value={form.primerNombre}
                    onChange={handleChange} onBlur={() => handleBlur('primerNombre', form.primerNombre)}
                    error={fieldErrors.primerNombre} touched={touched.primerNombre}
                  />
                  <FieldInput
                    label="Segundo nombre" name="segundoNombre" value={form.segundoNombre}
                    onChange={handleChange}
                  />
                  <FieldInput
                    label="Primer apellido" required name="primerApellido" value={form.primerApellido}
                    onChange={handleChange} onBlur={() => handleBlur('primerApellido', form.primerApellido)}
                    error={fieldErrors.primerApellido} touched={touched.primerApellido}
                  />
                  <FieldInput
                    label="Segundo apellido" name="segundoApellido" value={form.segundoApellido}
                    onChange={handleChange}
                  />
                  <FieldSelect
                    label="Tipo ID" required name="tipoIdentificacion" value={form.tipoIdentificacion}
                     onChange={handleChange} options={TIPOS_IDENTIFICACION.map(o => ({ value: o, label: etiquetaDatoPaciente(o) }))}
                  />
                  <div>
                    <label htmlFor="paciente-numero-id" className={cn('block text-sm font-medium text-neutral-700 mb-1', (touched.numeroIdentificacion && fieldErrors.numeroIdentificacion) || idError ? 'text-danger-700' : '')}>
                      Número ID <span aria-hidden="true" className="text-danger-700">*</span>
                    </label>
                    <div className="relative">
                      <TextoInput
                        id="paciente-numero-id" name="numeroIdentificacion" maxLength={limiteIdentificacion(form.tipoIdentificacion)}
                        required aria-invalid={!!((touched.numeroIdentificacion && fieldErrors.numeroIdentificacion) || idError)}
                        aria-describedby="paciente-numero-id-estado"
                        value={form.numeroIdentificacion}
                        onChange={(e) => { handleChange(e); checkIdentificacionExists(e.target.value); }}
                        onBlur={() => { handleBlur('numeroIdentificacion', form.numeroIdentificacion); checkIdentificacionExists(form.numeroIdentificacion); }}
                        className={cn('w-full border rounded-lg px-3 py-2 pr-10', (touched.numeroIdentificacion && fieldErrors.numeroIdentificacion) || idError ? 'border-danger-400 bg-danger-50' : '')}
                      />
                      {(touched.numeroIdentificacion && fieldErrors.numeroIdentificacion) || idError
                        ? <FieldErrorIcon />
                        : idChecking
                          ? <div className="absolute inset-y-0 right-0 flex items-center pr-3"><svg className="animate-spin h-4 w-4 text-primary-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg></div>
                          : null}
                    </div>
                    <div id="paciente-numero-id-estado" role="status" className="text-xs mt-1">
                      {touched.numeroIdentificacion && fieldErrors.numeroIdentificacion && <p className="text-danger-700">{fieldErrors.numeroIdentificacion}</p>}
                      {idError && <p className="text-danger-700">{idError}</p>}
                      {idChecking && <p className="text-primary-800">Verificando identificación…</p>}
                    </div>
                  </div>
                  <FieldSelect
                    label="Género" required name="genero" value={form.genero}
                     onChange={handleChange} options={GENEROS.map(o => ({ value: o, label: etiquetaDatoPaciente(o) }))}
                  />
                  <FieldInput
                     label="Fecha de nacimiento" required type="date" name="fechaNacimiento" value={form.fechaNacimiento}
                    onChange={handleChange} onBlur={() => handleBlur('fechaNacimiento', form.fechaNacimiento)}
                    error={fieldErrors.fechaNacimiento} touched={touched.fechaNacimiento}
                  />
                  <FieldSelect
                     label="Estado civil" required name="estadoCivil" value={form.estadoCivil}
                     onChange={handleChange} options={ESTADOS_CIVIL.map(o => ({ value: o, label: etiquetaDatoPaciente(o) }))}
                  />
                </div>
              )}

              {section === 1 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FieldInput label="Teléfono" required name="telefono" value={form.telefono} onChange={handleChange}
                    onBlur={() => handleBlur('telefono', form.telefono)} error={fieldErrors.telefono} touched={touched.telefono} />
                  <FieldInput label="Teléfono Secundario" name="telefonoSecundario" value={form.telefonoSecundario} onChange={handleChange}
                    onBlur={() => handleBlur('telefonoSecundario', form.telefonoSecundario)} error={fieldErrors.telefonoSecundario} touched={touched.telefonoSecundario} />
                  <FieldInput type="email" label="Correo electrónico" name="email" value={form.email} onChange={handleChange}
                    onBlur={() => handleBlur('email', form.email)} error={fieldErrors.email} touched={touched.email} />
                  <div className="md:col-span-2">
                    <FieldInput
                      label="Dirección" required name="direccion" value={form.direccion}
                      onChange={handleChange} onBlur={() => handleBlur('direccion', form.direccion)}
                      error={fieldErrors.direccion} touched={touched.direccion}
                    />
                  </div>
                  <UbicacionSelector
                    provincia={form.provincia}
                    canton={form.canton}
                    parroquia={form.parroquia}
                    zona={form.zona}
                    onChange={onUbicacionChange}
                    onBlur={onUbicacionBlur}
                    errors={fieldErrors}
                    touched={touched}
                  />
                </div>
              )}

              {section === 2 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FieldSelect
                    label="Grupo Sanguíneo" required name="grupoSanguineo" value={form.grupoSanguineo}
                     onChange={handleChange} options={GRUPOS_SANGUINEOS.map(o => ({ value: o, label: etiquetaDatoPaciente(o) }))}
                  />
                  <FieldSelect
                     label="Tipo de seguro" required name="tipoSeguro" value={form.tipoSeguro}
                     onChange={handleChange} options={TIPOS_SEGURO.map(o => ({ value: o, label: etiquetaDatoPaciente(o) }))}
                  />
                  <FieldSelect
                    label="Convenio" name="nombreConvenio" value={form.nombreConvenio}
                    onChange={handleChange} options={CONVENIO_OPTS.map(o => ({ value: o, label: o.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) }))}
                  />
                  <ChipsInput
                    label="Alergias"
                    placeholder="Escriba una alergia y presione Enter"
                    values={form.alergias ? csvToArray(form.alergias) : []}
                    onChange={(arr) => setAlergias(arr)}
                    helpText="Use Enter o coma para separar"
                  />
                  <div className="md:col-span-2">
                    <ChipsInput
                       label="Enfermedades preexistentes"
                      placeholder="Escriba una enfermedad y presione Enter"
                      values={form.enfermedadesPreexistentes ? csvToArray(form.enfermedadesPreexistentes) : []}
                      onChange={(arr) => setEnfermedades(arr)}
                      helpText="Use Enter o coma para separar"
                    />
                  </div>
                </div>
              )}

              {section === 3 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FieldInput
                     label="Nombre del contacto" required name="emergenciaNombre" value={form.emergenciaNombre}
                    onChange={handleChange} onBlur={() => handleBlur('emergenciaNombre', form.emergenciaNombre)}
                    error={fieldErrors.emergenciaNombre} touched={touched.emergenciaNombre}
                  />
                  <FieldInput
                    label="Teléfono" required name="emergenciaTelefono" value={form.emergenciaTelefono}
                    onChange={handleChange} onBlur={() => handleBlur('emergenciaTelefono', form.emergenciaTelefono)}
                    error={fieldErrors.emergenciaTelefono} touched={touched.emergenciaTelefono}
                  />
                  <FieldInput
                    label="Parentesco" required name="emergenciaParentesco" value={form.emergenciaParentesco}
                    onChange={handleChange} onBlur={() => handleBlur('emergenciaParentesco', form.emergenciaParentesco)}
                    error={fieldErrors.emergenciaParentesco} touched={touched.emergenciaParentesco}
                  />
                </div>
              )}

              {section === 4 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FieldInput label="Empresa" name="laboralEmpresa" value={form.laboralEmpresa} onChange={handleChange} />
                  <FieldInput label="Cargo" name="laboralCargo" value={form.laboralCargo} onChange={handleChange} />
                  <FieldInput label="Dirección Trabajo" name="laboralDireccion" value={form.laboralDireccion} onChange={handleChange} />
                  <FieldInput
                     label="Teléfono del trabajo" name="laboralTelefono" value={form.laboralTelefono}
                    onChange={handleChange} onBlur={() => handleBlur('laboralTelefono', form.laboralTelefono)}
                    error={fieldErrors.laboralTelefono} touched={touched.laboralTelefono}
                  />
                </div>
              )}
            </form>

            <div className="flex items-center justify-between p-6 border-t">
              <div className="flex gap-2">
                {section > 0 && <button onClick={() => setSection(section - 1)} className="px-4 py-2 border rounded-lg hover:bg-neutral-50">Anterior</button>}
                {section < sections.length - 1 && <button onClick={() => setSection(section + 1)} className="px-4 py-2 bg-neutral-100 rounded-lg hover:bg-neutral-200">Siguiente</button>}
              </div>
              <div className="flex gap-2">
                <button onClick={() => setShowForm(false)} className="px-4 py-2 border rounded-lg hover:bg-neutral-50">Cancelar</button>
                <button onClick={onSave} disabled={saving} className="px-6 py-2 bg-primary-800 text-white rounded-lg hover:bg-primary-900 disabled:opacity-50">
                  {saving ? 'Guardando...' : editingId ? 'Actualizar' : 'Crear'}
                </button>
              </div>
            </div>
        </DialogoModal>
      )}

      {/* Detalle Modal */}
      {showDetail && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-start justify-center pt-10 pb-10 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl mx-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b sticky top-0 bg-white z-10">
              <h2 className="text-lg font-bold">{showDetail.nombres} {showDetail.apellidos}</h2>
              <button onClick={() => { setShowDetail(null); setHistorial([]); }} className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
            </div>
            <div className="p-6 space-y-6">
              <div>
                 <h3 className="font-semibold text-neutral-900 mb-3 flex items-center gap-2"><User size={16} className="text-primary-600" /> Datos personales</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                   <div><span className="text-neutral-500 block">Tipo de identificación</span><span className="font-medium">{etiquetaDatoPaciente(showDetail.tipoIdentificacion)}</span></div>
                   <div><span className="text-neutral-500 block">Número de identificación</span><span className="font-medium">{showDetail.numeroIdentificacion}</span></div>
                   <div><span className="text-neutral-500 block">Género</span><span className="font-medium">{etiquetaDatoPaciente(showDetail.genero)}</span></div>
                   <div><span className="text-neutral-500 block">Fecha de nacimiento</span><span className="font-medium">{showDetail.fechaNacimiento ? formatDate(showDetail.fechaNacimiento) : '-'}</span></div>
                  <div><span className="text-neutral-500 block">Edad</span><span className="font-medium">{calcEdad(showDetail.fechaNacimiento)}</span></div>
                   <div><span className="text-neutral-500 block">Estado civil</span><span className="font-medium">{etiquetaDatoPaciente(showDetail.estadoCivil)}</span></div>
                </div>
              </div>

              <div className="border-t pt-4">
                <h3 className="font-semibold text-neutral-900 mb-3 flex items-center gap-2"><Phone size={16} className="text-primary-600" /> Contacto y Dirección</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                  <div><span className="text-neutral-500 block">Teléfono</span><span className="font-medium">{showDetail.telefono || '-'}</span></div>
                  <div><span className="text-neutral-500 block">Teléfono Secundario</span><span className="font-medium">{showDetail.telefonoSecundario || '-'}</span></div>
                  <div><span className="text-neutral-500 block">Dirección</span><span className="font-medium">{showDetail.direccion || '-'}</span></div>
                  <div><span className="text-neutral-500 block">Provincia</span><span className="font-medium">{showDetail.provincia || '-'}</span></div>
                  <div><span className="text-neutral-500 block">Cantón</span><span className="font-medium">{showDetail.canton || '-'}</span></div>
                  <div><span className="text-neutral-500 block">Parroquia</span><span className="font-medium">{showDetail.parroquia || '-'}</span></div>
                  <div><span className="text-neutral-500 block">Zona</span><span className="font-medium">{showDetail.zona || '-'}</span></div>
                </div>
              </div>

              <div className="border-t pt-4">
                <h3 className="font-semibold text-neutral-900 mb-3 flex items-center gap-2"><Stethoscope size={16} className="text-primary-600" /> Información Médica</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                   <div><span className="text-neutral-500 block">Grupo sanguíneo</span><span className="font-medium">{etiquetaDatoPaciente(showDetail.grupoSanguineo)}</span></div>
                   <div><span className="text-neutral-500 block">Tipo de seguro</span><span className="font-medium">{etiquetaDatoPaciente(showDetail.tipoSeguro)}</span></div>
                  <div><span className="text-neutral-500 block">Convenio</span><span className="font-medium">{showDetail.nombreConvenio || '-'}</span></div>
                  <div><span className="text-neutral-500 block">Alergias</span><span className="font-medium">{showDetail.alergias || '-'}</span></div>
                   <div className="md:col-span-2"><span className="text-neutral-500 block">Enfermedades preexistentes</span><span className="font-medium">{showDetail.enfermedadesPreexistentes || '-'}</span></div>
                </div>
              </div>

              <div className="border-t pt-4">
                 <h3 className="font-semibold text-neutral-900 mb-3 flex items-center gap-2"><AlertTriangle size={16} className="text-primary-600" /> Contacto de emergencia</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                  <div><span className="text-neutral-500 block">Nombre</span><span className="font-medium">{showDetail.emergenciaNombre || '-'}</span></div>
                  <div><span className="text-neutral-500 block">Teléfono</span><span className="font-medium">{showDetail.emergenciaTelefono || '-'}</span></div>
                  <div><span className="text-neutral-500 block">Parentesco</span><span className="font-medium">{showDetail.emergenciaParentesco || '-'}</span></div>
                </div>
              </div>

              <div className="border-t pt-4">
                <h3 className="font-semibold text-neutral-900 mb-3 flex items-center gap-2"><FileText size={16} className="text-primary-600" /> Información Laboral</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                  <div><span className="text-neutral-500 block">Empresa</span><span className="font-medium">{showDetail.laboralEmpresa || '-'}</span></div>
                  <div><span className="text-neutral-500 block">Cargo</span><span className="font-medium">{showDetail.laboralCargo || '-'}</span></div>
                  <div><span className="text-neutral-500 block">Dirección</span><span className="font-medium">{showDetail.laboralDireccion || '-'}</span></div>
                  <div><span className="text-neutral-500 block">Teléfono</span><span className="font-medium">{showDetail.laboralTelefono || '-'}</span></div>
                </div>
              </div>

              <div className="border-t pt-4">
                 <h3 className="font-semibold text-neutral-900 mb-3 flex items-center gap-2"><CheckCircle size={16} className="text-primary-600" /> Estado de la cuenta</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
                  <div>
                    <span className="text-neutral-500 block">Estado</span>
                    <span className={cn('inline-block px-2 py-1 rounded-full text-xs font-medium', showDetail.bloqueado ? 'bg-danger-100 text-danger-800' : 'bg-success-100 text-success-800')}>
                      {showDetail.bloqueado ? 'Bloqueado' : 'Activo'}
                    </span>
                  </div>
                  {showDetail.bloqueado && (
                    <>
                      <div><span className="text-neutral-500 block">Motivo</span><span className="font-medium">{showDetail.motivoBloqueo || '-'}</span></div>
                       <div><span className="text-neutral-500 block">Fecha de bloqueo</span><span className="font-medium">{showDetail.fechaBloqueo ? formatDate(showDetail.fechaBloqueo) : '-'}</span></div>
                       {showDetail.fechaDesbloqueo && <div><span className="text-neutral-500 block">Fecha de desbloqueo</span><span className="font-medium">{formatDate(showDetail.fechaDesbloqueo)}</span></div>}
                    </>
                  )}
                </div>
              </div>

              <div className="border-t pt-4">
                <h3 className="font-semibold text-neutral-900 mb-3 flex items-center gap-2"><FileText size={16} className="text-primary-600" /> Historial Clínico por Especialidad</h3>
                {historial.length === 0 ? (
                  <p className="text-sm text-neutral-500">Sin historial registrado</p>
                ) : (
                  <div className="space-y-3">
                    {historial.map((h: any, i: number) => (
                      <div key={i} className="bg-neutral-50 rounded-lg p-4 flex items-center justify-between">
                        <p className="font-medium text-sm">{h.especialidad}</p>
                        <span className="text-xs text-neutral-500">{h.citas.length} {h.citas.length === 1 ? 'cita' : 'citas'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {showDetail.citas && showDetail.citas.length > 0 && (
                <div className="border-t pt-4">
                  <h3 className="font-semibold text-neutral-900 mb-3 flex items-center gap-2"><Calendar size={16} className="text-primary-600" /> Últimas Citas</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-neutral-500 border-b">
                          <th className="pb-2 pr-4 font-medium">Fecha</th>
                          <th className="pb-2 pr-4 font-medium">Hora</th>
                          <th className="pb-2 pr-4 font-medium">Especialidad</th>
                          <th className="pb-2 pr-4 font-medium">Estado</th>
                          <th className="pb-2 font-medium">Especialista</th>
                        </tr>
                      </thead>
                      <tbody>
                        {showDetail.citas.slice(0, 10).map((c: any) => (
                          <tr key={c.id} className="border-b last:border-0">
                            <td className="py-2 pr-4">{c.fecha ? formatDate(c.fecha) : '-'}</td>
                            <td className="py-2 pr-4 text-nowrap">{c.horaInicio ? `${c.horaInicio.slice(0, 5)} - ${c.horaFin ? c.horaFin.slice(0, 5) : ''}` : '-'}</td>
                            <td className="py-2 pr-4">{c.especialidad || '-'}</td>
                            <td className="py-2 pr-4">
                              <span className={cn('px-2 py-0.5 rounded-full text-xs font-medium', getEstadoCitaColor(c.estado))}>
                                 {etiquetaEstadoCita(c.estado)}
                              </span>
                            </td>
                            <td className="py-2">{c.especialista ? `${c.especialista.nombres} ${c.especialista.apellidos}` : '-'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
            <div className="p-6 border-t flex justify-end">
              <button onClick={() => { setShowDetail(null); setHistorial([]); }} className="px-4 py-2 border rounded-lg hover:bg-neutral-50">Cerrar</button>
            </div>
          </div>
        </div>
      )}

      {/* Bloqueo Modal */}
      {bloqueoTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setBloqueoTarget(null)}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md mx-4 p-6 space-y-4" onClick={(e) => e.stopPropagation()}>
             <h2 className="text-lg font-bold">Bloquear paciente</h2>
            <p className="text-sm text-neutral-500">{bloqueoTarget.nombres} {bloqueoTarget.apellidos} · {bloqueoTarget.numeroIdentificacion}</p>
            <div className="space-y-3">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Motivo <span className="text-danger-600">*</span></label>
                <TextoArea value={bloqueoMotivo} onChange={(e) => setBloqueoMotivo(e.target.value)}
                  className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm outline-hidden focus:ring-2 focus:ring-primary-500 min-h-[80px]"
                  placeholder="Motivo del bloqueo..." />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Especialidad (opcional)</label>
                <TextoInput type="text" value={bloqueoEspecialidad} onChange={(e) => setBloqueoEspecialidad(e.target.value)}
                  className="w-full border border-neutral-200 rounded-lg px-3 py-2 text-sm outline-hidden focus:ring-2 focus:ring-primary-500"
                   placeholder="Ej.: Neurología" />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={() => setBloqueoTarget(null)}>Cancelar</Button>
              <Button onClick={submitBloqueo} disabled={bloqueoSaving || !bloqueoMotivo.trim()}>
                {bloqueoSaving ? 'Bloqueando...' : 'Bloquear'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Inasistencias Modal */}
      {showInasistencias && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg mx-4">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-lg font-bold">Inasistencias - {showInasistencias.nombres} {showInasistencias.apellidos}</h2>
              <button onClick={() => { setShowInasistencias(null); setInasistenciasData([]); }} className="p-2 hover:bg-neutral-100 rounded-lg"><X size={20} /></button>
            </div>
            <div className="p-6">
              {inasistenciasData.length === 0 ? (
                <p className="text-sm text-neutral-500">Sin inasistencias registradas</p>
              ) : (
                <div className="space-y-3">
                  {inasistenciasData.map((i: any) => (
                    <div key={i.id} className="flex items-center justify-between bg-neutral-50 rounded-lg p-4">
                      <div>
                        <p className="font-medium text-sm">{i.especialidad}</p>
                        <p className="text-xs text-neutral-500">Última: {i.ultimaInasistencia ? formatDate(i.ultimaInasistencia) : 'N/A'}</p>
                      </div>
                      <span className={cn('px-3 py-1 rounded-full text-xs font-medium', getSeverityColor(i.contador))}>
                        {i.contador} {i.contador === 1 ? 'vez' : 'veces'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div className="p-6 border-t flex justify-end">
              <button onClick={() => { setShowInasistencias(null); setInasistenciasData([]); }} className="px-4 py-2 border rounded-lg hover:bg-neutral-50">Cerrar</button>
            </div>
          </div>
        </div>
      )}
    </PaginaAdminCompacta>
  );
}
