'use client';
import { coincidePersona } from '@/lib/busqueda-persona';

import { useState, useEffect, useRef } from 'react';
import { especialistasApi, especialidadesApi, consultoriosApi, sedesApi } from '@/lib/api-client';
import { cn, generatePassword } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { PaginaAdminCompacta } from '../components/PaginaAdminCompacta';
import { BuscarFiltro, PanelFiltrosCompacto, SelectorFiltro } from '../components/PanelFiltrosCompacto';
import { TablaEspecialistas } from './components/TablaEspecialistas';
import { requirePermission } from '@/lib/use-permission';
import { toast } from 'sonner';
import {
  X, ChevronLeft, ChevronRight, Eye, EyeOff, RotateCw,
} from 'lucide-react';
import { PageSkeleton } from '@/components/ui/skeleton';
import { useEspecialistaForm, ESTADO_CIVIL_OPTS, DOMINIO_CORREO_INSTITUCIONAL } from '../hooks/useEspecialistaForm';
import { useEspecialistaEstado } from '../hooks/useEspecialistaEstado';
import { PasswordStrengthBar } from '@/components/shared/FormField';
import { usePermisos } from '@/lib/use-permisos';
import { TextoInput } from '@/components/forms/CampoConContador';

export default function EspecialistasPage() {
  const [items, setItems] = useState<any[]>([]);
  const [especialidades, setEspecialidades] = useState<any[]>([]);
  const [consultorios, setConsultorios] = useState<any[]>([]);
  const [sedes, setSedes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [filterEspecialidad, setFilterEspecialidad] = useState('');
  const [filterEstado, setFilterEstado] = useState('');
  const [filterSede, setFilterSede] = useState('');
  const [emailSource, setEmailSource] = useState<'institucional' | 'secundario' | 'personal'>('institucional');

  const [wizardStep, setWizardStep] = useState(1);
  const [idChecking, setIdChecking] = useState(false);
  const [idError, setIdError] = useState('');
  const idCheckRef = useRef(0);
  const idCheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { can } = usePermisos();

  const {
    showForm, setShowForm, editingId, form, setForm, saving,
    touched, setTouched, fieldErrors, handleChange, openCreate, openEdit, handleSave,
    generatePassword: regeneratePassword, showPassword, toggleShowPassword,
  } = useEspecialistaForm();

  const {
    showEstadoModal, setShowEstadoModal, estadoTarget, estadoData, setEstadoData,
    estadoTouched, setEstadoTouched, estadoFieldErrors, setEstadoFieldErrors,
    openEstado, handleEstadoChange, handleEstadoBlur, handleEstadoSave, validateEstadoField,
  } = useEspecialistaEstado();

  const loadList = () => {
    especialistasApi.getAll()
      .then((data) => setItems(Array.isArray(data) ? data : []))
      .catch((e) => toast.error(e.message));
  };

  useEffect(() => {
    Promise.all([
      especialistasApi.getAll(),
      especialidadesApi.getAll(true),
      consultoriosApi.getAll(),
      sedesApi.getAll(true),
    ]).then(([esp, espcs, cons, sds]) => {
      setItems(Array.isArray(esp) ? esp : []);
      setEspecialidades(Array.isArray(espcs) ? espcs : []);
      setConsultorios(Array.isArray(cons) ? cons : []);
      setSedes(Array.isArray(sds) ? sds : []);
    }).catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setForm((prev) => {
      const src = emailSource === 'institucional'
        ? prev.emailInstitucional
        : emailSource === 'secundario'
        ? prev.emailSecundario
        : prev.emailPersonal;
      if (src && prev.email !== src) return { ...prev, email: src };
      return prev;
    });
  }, [emailSource, form.emailInstitucional, form.emailSecundario, form.emailPersonal, setForm]);

  const checkIdentificacionExists = async (numero: string) => {
    if (!numero || editingId) return;
    const seq = ++idCheckRef.current;
    setIdError('');
    setIdChecking(true);
    try {
      const result: any = await especialistasApi.findByIdentificacion(numero);
      if (seq !== idCheckRef.current) return;
      if (result?.exists || result?.especialista) {
        setIdError('Ya existe un especialista registrado con esta identificación');
      }
    } catch (e: any) {
      if (seq === idCheckRef.current) {
        setIdError(e?.data?.message || e?.message || 'Error al verificar identificación');
      }
    } finally {
      if (seq === idCheckRef.current) setIdChecking(false);
    }
  };

  const handleIdChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleChange(e);
    if (idCheckTimerRef.current) clearTimeout(idCheckTimerRef.current);
    const v = e.target.value;
    if (v.length < 8) { setIdError(''); setIdChecking(false); return; }
    idCheckTimerRef.current = setTimeout(() => checkIdentificacionExists(v), 400);
  };

  const handleOpenCreate = () => {
    if (!can('crear_especialista')) {
      toast.error('No tienes permiso para crear especialistas');
      return;
    }
    setWizardStep(1);
    setIdError('');
    setIdChecking(false);
    openCreate();
  };

  const handleBlurId = (name: string, value: string) => {
    if (name === 'numeroIdentificacion') {
      if (idCheckTimerRef.current) clearTimeout(idCheckTimerRef.current);
      checkIdentificacionExists(value);
    }
  };

  const validateStep = (step: number): boolean => {
    const required: Record<number, string[]> = {
      1: ['primerNombre', 'primerApellido', 'numeroIdentificacion', 'tipoIdentificacion'],
      2: ['emailInstitucional', 'telefono'],
      3: ['email', 'password'],
      4: ['codigoMsp', 'especialidad', 'tituloProfesional', 'sede'],
    };

    const fields = required[step] || [];
    const newTouched = { ...touched };
    const missing: string[] = [];

    fields.forEach((f) => {
      newTouched[f] = true;
      const v = (form as any)[f];
      if (!v || (f === 'emailInstitucional' && v.trim() === DOMINIO_CORREO_INSTITUCIONAL)) missing.push(f);
    });

    setTouched(newTouched);

    if (step === 1 && idError) {
      toast.error('Corrija la identificación antes de continuar');
      return false;
    }
    if (missing.length > 0) {
      const labels: Record<string, string> = {
        primerNombre: 'Primer nombre',
        primerApellido: 'Primer apellido',
        numeroIdentificacion: 'Número ID',
        tipoIdentificacion: 'Tipo ID',
        emailInstitucional: 'Correo institucional',
        telefono: 'Teléfono',
        email: 'Correo de acceso',
        password: 'Contraseña',
        codigoMsp: 'Código MSP',
        especialidad: 'Especialidad',
        tituloProfesional: 'Título profesional',
        sede: 'Sede',
      };
      toast.error(`Campos obligatorios: ${missing.map((f) => labels[f] || f).join(', ')}`);
      return false;
    }
    return true;
  };

  const goToStep = (step: number) => {
    if (step <= wizardStep) {
      setWizardStep(step);
      return;
    }
    if (!validateStep(wizardStep)) return;
    setWizardStep(step);
  };

  const consultoriosFiltrados = consultorios.filter((c) => c.sede === form.sede);

  if (loading) {
    return <PageSkeleton />;
  }

  const busqueda = search.trim().toLowerCase();
  const filteredItems = items.filter((item) => {
    const esp = item.especialista || {};
    const coincideBusqueda = coincidePersona(esp, busqueda) || (item.email || '').toLowerCase().includes(busqueda)
      || (esp.emailInstitucional || '').toLowerCase().includes(busqueda);
    return coincideBusqueda
      && (!filterEspecialidad || esp.especialidad === filterEspecialidad)
      && (!filterEstado || esp.estado === filterEstado)
      && (!filterSede || esp.sede === filterSede);
  });

  return (
    <PaginaAdminCompacta titulo="Especialistas" descripcion="Gestión de especialistas con credenciales y permisos"
      accion={{ etiqueta: 'Nuevo especialista', onClick: handleOpenCreate }}>
      <PanelFiltrosCompacto>
        <div className="grid gap-x-3 gap-y-2 [@container(min-width:19rem)]:grid-cols-2 [@container(min-width:43rem)]:grid-cols-[2fr_1fr_1fr_1fr]">
          <BuscarFiltro etiqueta="Buscar especialista" value={search} onChange={setSearch} placeholder="Nombre, identificación o correo" />
          <SelectorFiltro etiqueta="Especialidad" value={filterEspecialidad} onChange={setFilterEspecialidad}>
            <option value="">Todas</option>
            {especialidades.map(({ id, nombre }) => <option key={id} value={nombre}>{nombre}</option>)}
          </SelectorFiltro>
          <SelectorFiltro etiqueta="Estado" value={filterEstado} onChange={setFilterEstado}>
            <option value="">Todos</option>
            <option value="HABILITADO">Habilitado</option>
            <option value="DESHABILITADO">Deshabilitado</option>
            <option value="SUSPENDIDO_TEMPORAL">Suspendido</option>
          </SelectorFiltro>
          <SelectorFiltro etiqueta="Sede" value={filterSede} onChange={setFilterSede}>
            <option value="">Todas</option>
            {sedes.map(({ id, nombre }) => <option key={id} value={nombre}>{nombre}</option>)}
          </SelectorFiltro>
        </div>
      </PanelFiltrosCompacto>
      <TablaEspecialistas items={filteredItems} onEditar={(item) => {
        if (!can('editar_especialista')) { toast.error('No tienes permiso para editar'); return; }
        openEdit(item);
      }} onCambiarEstado={(item) => {
        if (!can('deshabilitar_especialista')) { toast.error('No tienes permiso para deshabilitar'); return; }
        openEstado(item);
      }} />

      {/* Modal del Formulario */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-3xl max-h-[calc(100vh-2rem)] flex flex-col">
            <div className="flex items-center justify-between p-6 border-b shrink-0">
              <h2 className="text-lg font-bold">
                {editingId ? 'Editar especialista' : 'Nuevo especialista'}
              </h2>
              <button onClick={() => setShowForm(false)} className="p-2 hover:bg-neutral-100 rounded-lg">
                <X size={20} />
              </button>
            </div>

            {/* Stepper solo en creación */}
            {!editingId && (
              <div className="flex px-6 pt-4 gap-2 shrink-0">
                {[1, 2, 3, 4].map((s) => (
                  <div key={s} className="flex items-center gap-2">
                    <div className={cn(
                      'w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors',
                      wizardStep >= s ? 'bg-primary-600 text-white' : 'bg-neutral-200 text-neutral-500',
                    )}>
                      {s}
                    </div>
                    <span className={cn('text-xs hidden sm:inline', wizardStep >= s ? 'text-primary-700 font-medium' : 'text-neutral-400')}>
                      {s === 1 && 'Datos Personales'}
                      {s === 2 && 'Contacto'}
                      {s === 3 && 'Credenciales'}
                      {s === 4 && 'Profesional'}
                    </span>
                    {s < 4 && <div className="w-8 h-0.5 bg-neutral-200 mx-1" />}
                  </div>
                ))}
              </div>
            )}

            <div className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0">
              {/* Modo edición: mostramos todo en una sola vista */}
              {editingId ? (
                <EditModeForm
                  form={form}
                  setForm={setForm}
                  touched={touched}
                  fieldErrors={fieldErrors}
                  handleChange={handleChange}
                  handleBlur={(name: string, value: string) => {
                    if (name === 'numeroIdentificacion') handleBlurId(name, value);
                  }}
                  handleIdChange={handleChange}
                  idError={idError}
                  idChecking={idChecking}
                  especialidades={especialidades}
                  sedes={sedes}
                  consultoriosFiltrados={consultoriosFiltrados}
                />
              ) : (
                <>
                  {wizardStep === 1 && (
                    <Step1DatosPersonales
                      form={form}
                      setForm={setForm}
                      touched={touched}
                      fieldErrors={fieldErrors}
                      handleChange={handleChange}
                      handleIdChange={handleIdChange}
                      idError={idError}
                      idChecking={idChecking}
                    />
                  )}
                  {wizardStep === 2 && (
                    <Step2Contacto
                      form={form}
                      setForm={setForm}
                      touched={touched}
                      fieldErrors={fieldErrors}
                      handleChange={handleChange}
                    />
                  )}
                  {wizardStep === 3 && (
                    <Step3Credenciales
                      form={form}
                      setForm={setForm}
                      touched={touched}
                      fieldErrors={fieldErrors}
                      handleChange={handleChange}
                      emailSource={emailSource}
                      setEmailSource={setEmailSource}
                      showPassword={showPassword}
                      toggleShowPassword={toggleShowPassword}
                      regeneratePassword={regeneratePassword}
                    />
                  )}
                  {wizardStep === 4 && (
                    <Step4Profesional
                      form={form}
                      setForm={setForm}
                      touched={touched}
                      fieldErrors={fieldErrors}
                      handleChange={handleChange}
                      sedes={sedes}
                      consultoriosFiltrados={consultoriosFiltrados}
                      especialidades={especialidades}
                    />
                  )}
                </>
              )}
            </div>

            <div className="flex items-center justify-between p-6 border-t shrink-0">
              <div>
                {!editingId && wizardStep > 1 && (
                  <button
                    onClick={() => setWizardStep(wizardStep - 1)}
                    className="flex items-center gap-1 px-4 py-2 border rounded-lg hover:bg-neutral-50"
                  >
                    <ChevronLeft size={16} /> Anterior
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => setShowForm(false)} className="px-4 py-2 border rounded-lg hover:bg-neutral-50">
                  Cancelar
                </button>
                {editingId ? (
                  <button
                    onClick={async () => { await handleSave(); loadList(); }}
                    disabled={saving}
                    className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
                  >
                    {saving ? 'Guardando...' : 'Actualizar'}
                  </button>
                ) : wizardStep < 4 ? (
                  <button
                    onClick={() => goToStep(wizardStep + 1)}
                    className="flex items-center gap-1 px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                  >
                    Siguiente <ChevronRight size={16} />
                  </button>
                ) : (
                  <button
                    onClick={async () => { await handleSave(); loadList(); }}
                    disabled={saving || idChecking}
                    className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
                  >
                    {saving ? 'Guardando...' : 'Crear Especialista'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de estado */}
      {showEstadoModal && estadoTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg mx-4">
            <div className="flex items-center justify-between p-6 border-b">
              <h2 className="text-lg font-bold">
                Cambiar estado — {(estadoTarget.especialista?.nombres || '')} {(estadoTarget.especialista?.apellidos || '')}
              </h2>
              <button onClick={() => setShowEstadoModal(false)} className="p-2 hover:bg-neutral-100 rounded-lg">
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1">Estado</label>
                <select
                  name="estado"
                  value={estadoData.estado}
                  onChange={(e) => handleEstadoChange(e, setEstadoData)}
                  className="w-full border rounded-lg px-3 py-2"
                >
                  <option value="HABILITADO">Habilitado</option>
                  <option value="DESHABILITADO">Deshabilitado</option>
                  <option value="SUSPENDIDO_TEMPORAL">Suspendido temporalmente</option>
                </select>
              </div>
              {estadoData.estado === 'SUSPENDIDO_TEMPORAL' && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className={cn('block text-sm font-medium mb-1', estadoTouched.fechaInicio && estadoFieldErrors.fechaInicio ? 'text-red-700' : 'text-neutral-700')}>
                      Fecha de inicio <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      name="fechaInicio"
                      value={estadoData.fechaInicio}
                      onChange={(e) => handleEstadoChange(e, setEstadoData)}
                      onBlur={() => handleEstadoBlur('fechaInicio', estadoData.fechaInicio, setEstadoTouched, validateEstadoField)}
                      className={cn('w-full border rounded-lg px-3 py-2', estadoTouched.fechaInicio && estadoFieldErrors.fechaInicio ? 'border-red-400' : '')}
                    />
                    {estadoTouched.fechaInicio && estadoFieldErrors.fechaInicio && <p className="text-xs text-red-500 mt-1">{estadoFieldErrors.fechaInicio}</p>}
                  </div>
                  <div>
                    <label className={cn('block text-sm font-medium mb-1', estadoTouched.fechaFin && estadoFieldErrors.fechaFin ? 'text-red-700' : 'text-neutral-700')}>
                      Fecha de fin <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      name="fechaFin"
                      value={estadoData.fechaFin}
                      onChange={(e) => handleEstadoChange(e, setEstadoData)}
                      onBlur={() => handleEstadoBlur('fechaFin', estadoData.fechaFin, setEstadoTouched, validateEstadoField)}
                      className={cn('w-full border rounded-lg px-3 py-2', estadoTouched.fechaFin && estadoFieldErrors.fechaFin ? 'border-red-400' : '')}
                    />
                    {estadoTouched.fechaFin && estadoFieldErrors.fechaFin && <p className="text-xs text-red-500 mt-1">{estadoFieldErrors.fechaFin}</p>}
                  </div>
                </div>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 p-6 border-t">
              <button onClick={() => setShowEstadoModal(false)} className="px-4 py-2 border rounded-lg hover:bg-neutral-50">
                Cancelar
              </button>
              <button
                onClick={() => handleEstadoSave(estadoTarget, estadoData, setShowEstadoModal, loadList, estadoFieldErrors, estadoTouched)}
                className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}
    </PaginaAdminCompacta>
  );
}

interface FieldInputProps extends Pick<React.InputHTMLAttributes<HTMLInputElement>, 'inputMode' | 'onFocus'> {
  type?: string;
  name: string;
  value: any;
  onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  onBlur?: () => void;
  error?: string;
  touched?: boolean;
  placeholder?: string;
  disabled?: boolean;
  maxLength?: number;
}

function FieldInput({ type = 'text', name, value, onChange, onBlur, error, touched, placeholder, disabled, maxLength, inputMode, onFocus }: FieldInputProps) {
  return (
    <div className="relative">
      <TextoInput
        type={type} inputMode={inputMode} onFocus={onFocus}
        name={name}
        value={value ?? ''}
        onChange={onChange}
        onBlur={onBlur}
        placeholder={placeholder}
        disabled={disabled}
        maxLength={maxLength}
        className={cn('w-full border rounded-lg px-3 py-2', touched && error ? 'border-red-400 bg-red-50 pr-10' : '')}
      />
      {touched && error && (
        <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none">
          <svg className="w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
        </div>
      )}
    </div>
  );
}

function FieldSelect({ name, value, onChange, onBlur, error, touched, options, placeholder, disabled }: any) {
  return (
    <div className="relative">
      <select
        name={name}
        value={value ?? ''}
        onChange={onChange}
        onBlur={onBlur}
        disabled={disabled}
        className={cn('w-full border rounded-lg px-3 py-2', touched && error ? 'border-red-400 bg-red-50 pr-10' : '')}
      >
        {placeholder && <option value="" disabled>{placeholder}</option>}
        {options.map((opt: any) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      {touched && error && (
        <div className="absolute right-10 top-1/2 -translate-y-1/2 pointer-events-none">
          <svg className="w-5 h-5 text-red-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
        </div>
      )}
    </div>
  );
}

function Step1DatosPersonales({ form, touched, fieldErrors, handleChange, handleIdChange, idError, idChecking }: any) {
  return (
    <>
      <h3 className="font-semibold text-neutral-900">Datos personales</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-medium mb-1 block">
            Primer nombre <span className="text-red-500">*</span>
          </label>
          <FieldInput name="primerNombre" value={form.primerNombre} onChange={handleChange}
            error={fieldErrors.primerNombre} touched={touched.primerNombre} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Segundo nombre</label>
          <FieldInput name="segundoNombre" value={form.segundoNombre} onChange={handleChange} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">
            Primer apellido <span className="text-red-500">*</span>
          </label>
          <FieldInput name="primerApellido" value={form.primerApellido} onChange={handleChange}
            error={fieldErrors.primerApellido} touched={touched.primerApellido} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Segundo apellido</label>
          <FieldInput name="segundoApellido" value={form.segundoApellido} onChange={handleChange} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Tipo ID</label>
          <FieldSelect
            name="tipoIdentificacion" value={form.tipoIdentificacion} onChange={handleChange}
            options={[{ value: 'CEDULA', label: 'Cédula' }, { value: 'PASAPORTE', label: 'Pasaporte' }]}
          />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">
            Número ID <span className="text-red-500">*</span>
          </label>
          <FieldInput name="numeroIdentificacion" value={form.numeroIdentificacion}
            onChange={handleIdChange} error={fieldErrors.numeroIdentificacion} touched={touched.numeroIdentificacion} />
          {idChecking && (
            <p className="text-[10px] text-neutral-400 mt-1">Verificando disponibilidad...</p>
          )}
          {idError && <p className="text-xs text-red-500 mt-1">{idError}</p>}
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Género</label>
          <FieldSelect name="genero" value={form.genero} onChange={handleChange}
            options={[{ value: 'MASCULINO', label: 'MASCULINO' }, { value: 'FEMENINO', label: 'FEMENINO' }, { value: 'OTRO', label: 'OTRO' }]} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Estado civil</label>
          <FieldSelect name="estadoCivil" value={form.estadoCivil} onChange={handleChange}
            options={ESTADO_CIVIL_OPTS.map((e) => ({ value: e, label: e }))} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Fecha nacimiento</label>
          <FieldInput type="date" name="fechaNacimiento" value={form.fechaNacimiento} onChange={handleChange} />
        </div>
      </div>
    </>
  );
}

function Step2Contacto({ form, touched, fieldErrors, handleChange }: any) {
  return (
    <>
      <h3 className="font-semibold text-neutral-900">Contacto</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label className="text-sm font-medium mb-1 block">
            Correo institucional (acceso principal) <span className="text-red-500">*</span>
          </label>
          <FieldInput inputMode="email" name="emailInstitucional" value={form.emailInstitucional} onChange={handleChange}
            onFocus={({ currentTarget }) => { if (currentTarget.value === DOMINIO_CORREO_INSTITUCIONAL) currentTarget.setSelectionRange(0, 0); }} error={fieldErrors.emailInstitucional} touched={touched.emailInstitucional} placeholder={`usuario${DOMINIO_CORREO_INSTITUCIONAL}`} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Correo secundario (opcional, para acceso alternativo)</label>
          <FieldInput type="email" name="emailSecundario" value={form.emailSecundario} onChange={handleChange}
            error={fieldErrors.emailSecundario} touched={touched.emailSecundario} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Correo personal</label>
          <FieldInput type="email" name="emailPersonal" value={form.emailPersonal} onChange={handleChange}
            error={fieldErrors.emailPersonal} touched={touched.emailPersonal} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">
            Teléfono <span className="text-red-500">*</span>
          </label>
          <FieldInput name="telefono" value={form.telefono} onChange={handleChange}
            error={fieldErrors.telefono} touched={touched.telefono} placeholder="09XXXXXXXX" />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Teléfono secundario</label>
          <FieldInput name="telefonoSecundario" value={form.telefonoSecundario} onChange={handleChange} />
        </div>
        <div className="md:col-span-2">
          <label className="text-sm font-medium mb-1 block">Dirección</label>
          <FieldInput name="direccion" value={form.direccion} onChange={handleChange} />
        </div>
      </div>
    </>
  );
}

interface Step3Props {
  form: any;
  setForm: any;
  touched: any;
  fieldErrors: any;
  handleChange: any;
  emailSource: 'institucional' | 'secundario' | 'personal';
  setEmailSource: (v: 'institucional' | 'secundario' | 'personal') => void;
  showPassword: boolean;
  toggleShowPassword: () => void;
  regeneratePassword: () => void;
}

function Step3Credenciales(props: Step3Props) {
  const { form, touched, fieldErrors, handleChange, emailSource, setEmailSource,
    showPassword, toggleShowPassword, regeneratePassword } = props;

  const strength = (() => {
    if (!form.password) return null;
    const lower = /[a-z]/.test(form.password);
    const upper = /[A-Z]/.test(form.password);
    const digit = /\d/.test(form.password);
    const sym = /[!@#$%^&*(),.?":{}|<>?_=+-]/.test(form.password);
    const len = form.password.length >= 12;
    let score = 0;
    if (lower) score++;
    if (upper) score++;
    if (digit) score++;
    if (sym) score++;
    if (len) score++;
    return score;
  })();

  return (
    <>
      <h3 className="font-semibold text-neutral-900">Credenciales</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-medium mb-1 block">
            Fuente de email <span className="text-red-500">*</span>
          </label>
          <FieldSelect
            value={emailSource} name="emailSource"
            options={[
              { value: 'institucional', label: 'Correo institucional' },
              { value: 'secundario', label: 'Correo secundario' },
              { value: 'personal', label: 'Correo personal' },
            ]}
            onChange={(e: any) => setEmailSource(e.target.value)}
          />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">
            Correo de acceso <span className="text-red-500">*</span>
          </label>
          <FieldInput type="email" name="email" value={form.email} onChange={handleChange}
            error={fieldErrors.email} touched={touched.email} />
        </div>

        <div className="md:col-span-2">
          <label className="text-sm font-medium mb-1 block">
            Contraseña <span className="text-red-500">*</span>
          </label>
          <div className="flex gap-2 items-stretch">
            <div className="flex-1 relative">
              <TextoInput
                type={showPassword ? 'text' : 'password'}
                name="password"
                value={form.password}
                onChange={handleChange}
                className={cn(
                  'w-full border rounded-lg px-3 py-2 pr-10 font-mono text-sm',
                  touched.password && fieldErrors.password ? 'border-red-400 bg-red-50' : '',
                )}
              />
              <button
                type="button"
                onClick={toggleShowPassword}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-neutral-500 hover:text-neutral-700"
                title={showPassword ? 'Ocultar' : 'Mostrar'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <button
              type="button"
              onClick={regeneratePassword}
              className="px-3 py-2 border rounded-lg hover:bg-neutral-50 flex items-center gap-1 text-sm"
              title="Generar nueva contraseña automática"
            >
              <RotateCw size={14} /> Regenerar
            </button>
          </div>
          {touched.password && fieldErrors.password && (
            <p className="text-xs text-red-500 mt-1">{fieldErrors.password}</p>
          )}
          {form.password && strength !== null && (
            <div className="mt-2">
              <PasswordStrengthBar score={strength} label={strength >= 4 ? 'Fuerte' : strength >= 3 ? 'Aceptable' : strength >= 1 ? 'Débil' : 'Insuficiente'} />
            </div>
          )}
          <p className="mt-2 text-xs text-neutral-500">
            La contraseña se genera automáticamente al abrir este formulario. Puedes regenerarla o copiarla después.
          </p>
        </div>
      </div>
    </>
  );
}

function Step4Profesional({ form, touched, fieldErrors, handleChange, sedes, consultoriosFiltrados, especialidades }: any) {
  const [showExtra, setShowExtra] = useState(false);
  const colorOptions = [
    { value: '#3B82F6', label: 'Azul' },
    { value: '#10B981', label: 'Verde' },
    { value: '#F59E0B', label: 'Ámbar' },
    { value: '#EF4444', label: 'Rojo' },
    { value: '#8B5CF6', label: 'Violeta' },
    { value: '#EC4899', label: 'Rosa' },
    { value: '#64748B', label: 'Gris' },
  ];

  return (
    <>
      <h3 className="font-semibold text-neutral-900">Datos profesionales</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-medium mb-1 block">
            Código MSP <span className="text-red-500">*</span>
          </label>
          <FieldInput name="codigoMsp" value={form.codigoMsp} onChange={handleChange}
            error={fieldErrors.codigoMsp} touched={touched.codigoMsp} placeholder="ej. MSP-001" />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">
            Especialidad <span className="text-red-500">*</span>
          </label>
          <FieldSelect
            name="especialidad" value={form.especialidad} onChange={handleChange}
            options={especialidades.map((e: any) => ({ value: e.nombre, label: e.nombre }))}
            placeholder="Seleccione..."
            error={fieldErrors.especialidad} touched={touched.especialidad}
          />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Subespecialidad</label>
          <FieldInput name="subEspecialidad" value={form.subEspecialidad} onChange={handleChange} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">
            Título profesional <span className="text-red-500">*</span>
          </label>
          <FieldInput name="tituloProfesional" value={form.tituloProfesional} onChange={handleChange}
            error={fieldErrors.tituloProfesional} touched={touched.tituloProfesional} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">
            Sede <span className="text-red-500">*</span>
          </label>
          <FieldSelect
            name="sede" value={form.sede} onChange={handleChange}
            options={sedes.map((s: any) => ({ value: s.nombre, label: s.nombre }))}
            placeholder="Seleccione..."
            error={fieldErrors.sede} touched={touched.sede}
          />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Consultorio predeterminado</label>
          <FieldSelect
            name="consultorioPredeterminado" value={form.consultorioPredeterminado} onChange={handleChange}
            options={[
              { value: '', label: form.sede ? 'Ninguno' : 'Selecciona primero una sede' },
              ...consultoriosFiltrados.map((c: any) => ({ value: c.nombre, label: c.nombre })),
            ]}
            disabled={!form.sede}
          />
        </div>
        <div className="md:col-span-2">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={!!form.tienePasantes}
              onChange={(e) => {
                const target = { name: 'tienePasantes', value: e.target.checked } as any;
                handleChange({ target } as any);
              }}
              className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
            />
            <span className="text-sm font-medium text-neutral-700">Habilitar pasantes</span>
          </label>
          <p className="text-xs text-neutral-400 mt-1 ml-7">
            Permite asignar pasantes a este especialista al crear citas.
          </p>
        </div>
      </div>

      <details className="pt-2" open={showExtra} onClick={() => setShowExtra((v) => !v)}>
        <summary className="cursor-pointer text-sm font-semibold text-neutral-700 hover:text-primary-700 select-none">
          Personalización del calendario
        </summary>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3">
          <div>
            <label className="text-sm font-medium mb-1 block">Color</label>
            <input
              type="color"
              value={form.colorCalendario || '#3B82F6'}
              onChange={(e) => handleChange({ target: { name: 'colorCalendario', value: e.target.value, type: 'color' } } as any)}
              className="h-10 w-20 border rounded-lg cursor-pointer p-1"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Código alfabético (2 letras)</label>
            <FieldInput name="codigoAlfabetico" value={form.codigoAlfabetico} onChange={handleChange} placeholder="ej. ME" maxLength={3} />
          </div>
        </div>
      </details>
    </>
  );
}

function EditModeForm(props: any) {
  const { form, setForm, touched, fieldErrors, handleChange, handleIdChange, idError, idChecking,
    especialidades, sedes, consultoriosFiltrados } = props;

  return (
    <div className="space-y-6">
      <h3 className="font-semibold text-neutral-900 pt-2 border-t">Datos personales</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-medium mb-1 block">Primer nombre <span className="text-red-500">*</span></label>
          <FieldInput name="primerNombre" value={form.primerNombre} onChange={handleChange}
            error={fieldErrors.primerNombre} touched={touched.primerNombre} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Segundo nombre</label>
          <FieldInput name="segundoNombre" value={form.segundoNombre} onChange={handleChange} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Primer apellido <span className="text-red-500">*</span></label>
          <FieldInput name="primerApellido" value={form.primerApellido} onChange={handleChange}
            error={fieldErrors.primerApellido} touched={touched.primerApellido} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Segundo apellido</label>
          <FieldInput name="segundoApellido" value={form.segundoApellido} onChange={handleChange} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Tipo ID</label>
          <FieldSelect
            name="tipoIdentificacion" value={form.tipoIdentificacion} onChange={handleChange}
            options={[{ value: 'CEDULA', label: 'Cédula' }, { value: 'PASAPORTE', label: 'Pasaporte' }]}
          />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">
            Número ID <span className="text-red-500">*</span>
          </label>
          <FieldInput name="numeroIdentificacion" value={form.numeroIdentificacion}
            onChange={handleIdChange} error={fieldErrors.numeroIdentificacion} touched={touched.numeroIdentificacion} />
          {idError && <p className="text-xs text-red-500 mt-1">{idError}</p>}
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Género</label>
          <FieldSelect name="genero" value={form.genero} onChange={handleChange}
            options={[{ value: 'MASCULINO', label: 'MASCULINO' }, { value: 'FEMENINO', label: 'FEMENINO' }, { value: 'OTRO', label: 'OTRO' }]} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Estado civil</label>
          <FieldSelect name="estadoCivil" value={form.estadoCivil} onChange={handleChange}
            options={ESTADO_CIVIL_OPTS.map((e) => ({ value: e, label: e }))} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Fecha nacimiento</label>
          <FieldInput type="date" name="fechaNacimiento" value={form.fechaNacimiento} onChange={handleChange} />
        </div>
      </div>

      <h3 className="font-semibold text-neutral-900 pt-2 border-t">Contacto</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <label className="text-sm font-medium mb-1 block">
            Correo institucional (acceso principal) <span className="text-red-500">*</span>
          </label>
          <FieldInput type="email" name="emailInstitucional" value={form.emailInstitucional} onChange={handleChange}
            error={fieldErrors.emailInstitucional} touched={touched.emailInstitucional} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Correo secundario</label>
          <FieldInput type="email" name="emailSecundario" value={form.emailSecundario} onChange={handleChange} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Correo personal</label>
          <FieldInput type="email" name="emailPersonal" value={form.emailPersonal} onChange={handleChange} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">
            Teléfono <span className="text-red-500">*</span>
          </label>
          <FieldInput name="telefono" value={form.telefono} onChange={handleChange}
            error={fieldErrors.telefono} touched={touched.telefono} placeholder="09XXXXXXXX" />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Teléfono secundario</label>
          <FieldInput name="telefonoSecundario" value={form.telefonoSecundario} onChange={handleChange} />
        </div>
        <div className="md:col-span-2">
          <label className="text-sm font-medium mb-1 block">Dirección</label>
          <FieldInput name="direccion" value={form.direccion} onChange={handleChange} />
        </div>
      </div>

      <h3 className="font-semibold text-neutral-900 pt-2 border-t">Datos profesionales</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-medium mb-1 block">
            Código MSP <span className="text-red-500">*</span>
          </label>
          <FieldInput name="codigoMsp" value={form.codigoMsp} onChange={handleChange}
            error={fieldErrors.codigoMsp} touched={touched.codigoMsp} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">
            Especialidad <span className="text-red-500">*</span>
          </label>
          <FieldSelect
            name="especialidad" value={form.especialidad} onChange={handleChange}
            options={especialidades.map((e: any) => ({ value: e.nombre, label: e.nombre }))}
            error={fieldErrors.especialidad} touched={touched.especialidad}
          />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Subespecialidad</label>
          <FieldInput name="subEspecialidad" value={form.subEspecialidad} onChange={handleChange} />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">
            Título profesional <span className="text-red-500">*</span>
          </label>
          <FieldInput name="tituloProfesional" value={form.tituloProfesional} onChange={handleChange}
            error={fieldErrors.tituloProfesional} touched={touched.tituloProfesional} />
        </div>
      </div>

      <h3 className="font-semibold text-neutral-900 pt-2 border-t">Ubicación de atención</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="text-sm font-medium mb-1 block">
            Sede <span className="text-red-500">*</span>
          </label>
          <FieldSelect
            name="sede" value={form.sede} onChange={handleChange}
            options={sedes.map((s: any) => ({ value: s.nombre, label: s.nombre }))}
            error={fieldErrors.sede} touched={touched.sede}
          />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Consultorio predeterminado</label>
          <FieldSelect
            name="consultorioPredeterminado" value={form.consultorioPredeterminado} onChange={handleChange}
            options={[
              { value: '', label: form.sede ? 'Ninguno' : 'Selecciona primero una sede' },
              ...consultoriosFiltrados.map((c: any) => ({ value: c.nombre, label: c.nombre })),
            ]}
            disabled={!form.sede}
          />
        </div>
        <div className="md:col-span-2 pt-2">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={!!form.tienePasantes}
              onChange={(e) =>
                setForm((prev: any) => ({ ...prev, tienePasantes: e.target.checked }))
              }
              className="w-4 h-4 rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
            />
            <span className="text-sm font-medium text-neutral-700">Habilitar pasantes</span>
          </label>
        </div>
        <div className="md:col-span-2 pt-2">
          <label className="text-sm font-medium mb-1 block">Color de calendario</label>
          <input
            type="color"
            value={form.colorCalendario || '#3B82F6'}
            onChange={(e) => setForm((prev: any) => ({ ...prev, colorCalendario: e.target.value }))}
            className="h-10 w-20 border rounded-lg cursor-pointer p-1"
          />
        </div>
        <div className="md:col-span-2">
          <label className="text-sm font-medium mb-1 block">Código alfabético (2 letras)</label>
          <FieldInput name="codigoAlfabetico" value={form.codigoAlfabetico}
            onChange={(e: any) => {
              handleChange({ target: { name: 'codigoAlfabetico', value: e.target.value.slice(0, 3) } } as any);
            }}
            maxLength={3} />
        </div>
      </div>
    </div>
  );
}
