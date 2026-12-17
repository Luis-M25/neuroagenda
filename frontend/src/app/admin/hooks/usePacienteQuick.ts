import { useState, useCallback } from 'react';
import { pacientesApi } from '@/lib/api-client';
import { useCarga } from '@/hooks/useCarga';
import { validateNombres, validateIdentificacion, validatePhoneEcuador, validatePastDate, validateEmail } from '@/lib/validators';
import { formatearNombrePropio } from '@/lib/nombres-persona';
import { toast } from 'sonner';

interface QuickPacienteData {
  tipoIdentificacion: string;
  numeroIdentificacion: string;
  nombres: string;
  apellidos: string;
  fechaNacimiento: string;
  genero: string;
  estadoCivil: string;
  telefono: string;
  email: string;
  emergenciaNombre: string;
  emergenciaTelefono: string;
  emergenciaParentesco: string;
  direccion: string;
  provincia: string;
  canton: string;
  parroquia: string;
  zona: string;
  grupoSanguineo: string;
  tipoSeguro: string;
}

// El grupo sanguíneo no se inventa: queda «No lo sabe» hasta que se registre el real.
const PACIENTE_RAPIDO_VACIO: QuickPacienteData = {
  tipoIdentificacion: 'CEDULA',
  numeroIdentificacion: '',
  nombres: '',
  apellidos: '',
  fechaNacimiento: '',
  genero: 'MASCULINO',
  estadoCivil: 'SOLTERO',
  telefono: '',
  email: '',
  emergenciaNombre: '', emergenciaTelefono: '', emergenciaParentesco: '',
  direccion: '',
  provincia: '',
  canton: '',
  parroquia: '',
  zona: '',
  grupoSanguineo: 'DESCONOCIDO',
  tipoSeguro: 'PARTICULAR',
};

export function usePacienteQuick(onPacienteCreated?: (p: any) => void) {
  const [showQuickPaciente, setShowQuickPaciente] = useState(false);
  const [quickPaciente, setQuickPaciente] = useState<QuickPacienteData>(PACIENTE_RAPIDO_VACIO);
  const [savingQuick, setSavingQuick] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState('');
  const [quickTouched, setQuickTouched] = useState<Record<string, boolean>>({});
  const errorFormato = validateIdentificacion(quickPaciente.tipoIdentificacion, quickPaciente.numeroIdentificacion).message;
  const cedula = showQuickPaciente && quickPaciente.tipoIdentificacion === 'CEDULA' && !errorFormato
    ? quickPaciente.numeroIdentificacion.trim()
    : '';
  // Se consulta tras una pausa al escribir; cada respuesta queda asociada a la cédula consultada.
  const consultaCedula = useCarga(cedula || null,
    (signal) => pacientesApi.findByIdentificacion(cedula, { signal, cache: 'no-store' }), { retraso: 180 });
  const verificandoCedula = consultaCedula.cargando;
  const estadoCedula = !cedula || verificandoCedula ? undefined
    : consultaCedula.error ? 'no-verificada' : consultaCedula.datos ? 'registrada' : 'disponible';
  const cedulaRegistrada = estadoCedula === 'registrada';
  const avisoCedula = verificandoCedula ? 'Verificando si la cédula ya está registrada…'
    : estadoCedula === 'no-verificada' ? 'No se pudo verificar la cédula. Se comprobará al guardar.' : '';
  const { recargar: descartarConsultaCedula } = consultaCedula;

  const quickErrors: Record<string, string> = {
    numeroIdentificacion: cedulaRegistrada ? 'Ya existe un paciente registrado con esta cédula.' : errorFormato,
    nombres: validateNombres(quickPaciente.nombres, 'Nombres').message,
    apellidos: validateNombres(quickPaciente.apellidos, 'Apellidos').message,
    telefono: validatePhoneEcuador(quickPaciente.telefono, 'Teléfono').message,
    email: quickPaciente.email.trim() ? validateEmail(quickPaciente.email).message : '',
    fechaNacimiento: validatePastDate(quickPaciente.fechaNacimiento, 'Fecha de nacimiento').message,
    emergenciaNombre: validateNombres(quickPaciente.emergenciaNombre, 'Nombre de contacto').message,
    emergenciaTelefono: validatePhoneEcuador(quickPaciente.emergenciaTelefono, 'Teléfono de emergencia').message,
    emergenciaParentesco: validateNombres(quickPaciente.emergenciaParentesco, 'Parentesco').message,
    direccion: quickPaciente.direccion.trim() ? '' : 'La dirección es obligatoria',
    provincia: quickPaciente.provincia ? '' : 'La provincia es obligatoria',
    canton: quickPaciente.canton ? '' : 'El cantón es obligatorio',
  };
  const handleQuickBlur = useCallback((name: string, _value?: string) => {
    setQuickTouched((prev) => ({ ...prev, [name]: true }));
  }, []);

  const handleQuickChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.currentTarget;
    setQuickPaciente((prev) => ({ ...prev, [name]: value }));
    handleQuickBlur(name === 'tipoIdentificacion' ? 'numeroIdentificacion' : name);
  }, [handleQuickBlur]);

  const handleQuickSave = async () => {
    if (savingQuick || verificandoCedula || cedulaRegistrada) return;
    setErrorGuardado('');
    setQuickTouched(Object.fromEntries(Object.keys(quickErrors).map((campo) => [campo, true])));
    const primerError = Object.values(quickErrors).find(Boolean);
    if (primerError) {
      setErrorGuardado(primerError);
      return;
    }

    setSavingQuick(true);
    try {
      const nombresPropios = formatearNombrePropio(quickPaciente.nombres);
      const apellidosPropios = formatearNombrePropio(quickPaciente.apellidos);
      const [primerNombre, ...nombres] = nombresPropios.split(' ');
      const [primerApellido, ...apellidos] = apellidosPropios.split(' ');
      const datos = {
        ...quickPaciente,
        nombres: nombresPropios, apellidos: apellidosPropios,
        numeroIdentificacion: quickPaciente.numeroIdentificacion.trim(),
        email: quickPaciente.email.trim() || undefined,
        primerNombre, segundoNombre: nombres.join(' '), primerApellido, segundoApellido: apellidos.join(' '),
      };
      const p = await pacientesApi.create(datos);
      if (onPacienteCreated) onPacienteCreated(p);
      setShowQuickPaciente(false);
      setQuickPaciente(PACIENTE_RAPIDO_VACIO);
      setQuickTouched({});
      toast.success('Paciente creado rápidamente');
    } catch (error) {
      setErrorGuardado(error instanceof Error ? error.message : 'No se pudo guardar el paciente.');
    } finally {
      setSavingQuick(false);
    }
  };

  const setQuickPacienteField = useCallback((field: string, value: string) => {
    setQuickPaciente((prev) => ({ ...prev, [field]: value }));
  }, []);

  const openQuickPaciente = useCallback(() => {
    setQuickPaciente(PACIENTE_RAPIDO_VACIO);
    setQuickTouched({});
    setErrorGuardado('');
    setShowQuickPaciente(true);
    // Un registro nuevo vuelve a verificar la cédula aunque coincida con la consultada antes.
    descartarConsultaCedula();
  }, [descartarConsultaCedula]);

  return {
    showQuickPaciente,
    setShowQuickPaciente,
    quickPaciente,
    setQuickPaciente,
    savingQuick,
    errorGuardado,
    setSavingQuick,
    quickTouched,
    setQuickTouched,
    quickErrors,
    avisoCedula,
    verificandoCedula,
    cedulaRegistrada,
    handleQuickChange,
    handleQuickBlur,
    handleQuickSave,
    openQuickPaciente,
    setQuickPacienteField,
  };
}
