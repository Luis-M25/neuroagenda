'use client';

import { useState, useCallback, useRef } from 'react';
import { validateEmail } from '@/lib/validators';
import { cantidadConUnidad } from '@/lib/utils';
import { citasApi, pacientesApi } from '@/lib/api-client';
import { toast } from 'sonner';

export interface EspecialistaCita {
  id: string;
  nombre: string;
  especialidad: string;
  tienePasantes: boolean;
  pasanteId?: string;
  sede: string;
  consultorio: string;
  citasCount: number;
  fechas: CitaFecha[];
}

export interface CitaFecha {
  fecha: string;
  horaInicio: string;
  horaFin: string;
  duracionMinutos: number;
  consultorio: string;
}

/** Si lo asignado a los especialistas supera el total del protocolo, quita el exceso empezando por el último. */
export function ajustarCitasAlTotal(especialistas: EspecialistaCita[], total: number): EspecialistaCita[] {
  let exceso = especialistas.reduce((suma, e) => suma + e.citasCount, 0) - total;
  if (exceso <= 0) return especialistas;
  return [...especialistas].reverse().map((e) => {
    const quitar = Math.min(exceso, e.citasCount);
    exceso -= quitar;
    return quitar ? { ...e, citasCount: e.citasCount - quitar, fechas: e.fechas.slice(0, e.citasCount - quitar) } : e;
  }).reverse();
}

export const PROTOCOLOS = [
  { value: 'UNICA', label: 'Única', citas: 1, desc: 'Consulta sin seguimiento programado' },
  { value: 'CONTROL', label: 'Control', citas: 3, desc: 'Seguimiento de tratamiento' },
  { value: 'EVALUACION', label: 'Evaluación', citas: 4, desc: 'Primera consulta o valoración inicial' },
  { value: 'MANTENIMIENTO', label: 'Mantenimiento', citas: 5, desc: 'Consulta de mantenimiento periódico' },
];

export interface WizardState {
  pacienteId: string;
  pacienteNombre: string;
  pacienteIdentificacion: string;
  tipo: string;
  totalCitas: number;
  motivo: string;
  especialidad: string;
  especialistas: EspecialistaCita[];
  notificarWhatsapp: boolean;
  notificarCorreo: boolean;
  /** Correo al que se envía la confirmación; es el del paciente o uno nuevo escrito en el paso 3. */
  correoConfirmacion: string;
  /** Guarda el correo escrito en el paso 3 en el registro del paciente (solo si no tenía). */
  guardarCorreoPaciente: boolean;
}

export const INITIAL_WIZARD: WizardState = {
  pacienteId: '',
  pacienteNombre: '',
  pacienteIdentificacion: '',
  tipo: '',
  totalCitas: 0,
  motivo: '',
  especialidad: '',
  especialistas: [],
  notificarWhatsapp: false,
  notificarCorreo: false,
  correoConfirmacion: '',
  guardarCorreoPaciente: false,
};

/** Lo que hay que reiniciar al cambiar de paciente, para no enviarle la confirmación al correo de otro. */
export const CONFIRMACION_SIN_CORREO = {
  notificarCorreo: false, correoConfirmacion: '', guardarCorreoPaciente: false,
} as const;

export function useAppointmentWizard() {
  const [wizard, setWizardState] = useState<WizardState>({ ...INITIAL_WIZARD });
  const [wizardErrors, setWizardErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const enviando = useRef(false);

  const setWizard = useCallback(
    (updater: WizardState | ((prev: WizardState) => WizardState)) => {
      setWizardState((prev) => (typeof updater === 'function' ? (updater as (p: WizardState) => WizardState)(prev) : updater));
    },
    [],
  );

  const totalCitasAgendadas = wizard.especialistas.reduce(
    (sum, esp) => sum + esp.fechas.length, 0,
  );

  const validateStep2 = useCallback((): boolean => {
    const errs: Record<string, string> = {};
    if (!wizard.tipo) errs.tipo = 'Seleccione un protocolo.';
    if (!wizard.especialidad) errs.especialidad = 'Seleccione una especialidad.';
    if (wizard.especialistas.length === 0) errs.especialistas = 'Seleccione al menos un especialista.';
    setWizardErrors(errs);
    return Object.keys(errs).length === 0;
  }, [wizard.tipo, wizard.especialidad, wizard.especialistas]);

  const validateStep3 = useCallback((): boolean => {
    const errs: Record<string, string> = {};
    if (!wizard.tipo) errs.fechas = 'Seleccione un protocolo antes de guardar.';
    const totalAsignadas = wizard.especialistas.reduce((s, e) => s + e.citasCount, 0);
    if (totalAsignadas !== wizard.totalCitas) {
      errs.citasCount = `El total de citas asignadas (${totalAsignadas}) debe coincidir con el protocolo (${wizard.totalCitas})`;
    }
    if (totalCitasAgendadas !== wizard.totalCitas || wizard.especialistas.some((esp) => esp.fechas.length !== esp.citasCount)) {
      errs.fechas = `Complete las ${wizard.totalCitas} citas según la asignación de cada especialista`;
    }
    if (wizard.notificarCorreo && !validateEmail(wizard.correoConfirmacion.trim()).valid) {
      errs.correoConfirmacion = 'Ingrese un correo electrónico válido';
    }
    setWizardErrors(errs);
    return Object.keys(errs).length === 0;
  }, [wizard.especialistas, wizard.totalCitas, wizard.tipo, totalCitasAgendadas, wizard.notificarCorreo, wizard.correoConfirmacion]);

  const handleSaveAll = useCallback(
    async (onSuccess: () => void) => {
      if (enviando.current || !validateStep3()) return;
      enviando.current = true;
      setSaving(true);
      try {
        const correo = wizard.notificarCorreo ? wizard.correoConfirmacion.trim() : '';
        const payloads = wizard.especialistas.flatMap((esp) =>
          esp.fechas.map((f) => ({
            pacienteId: wizard.pacienteId,
            especialistaId: esp.id,
            especialidad: esp.especialidad,
            fecha: f.fecha,
            horaInicio: f.horaInicio,
            horaFin: f.horaFin,
            duracionMinutos: f.duracionMinutos,
            motivo: wizard.motivo,
            tipo: wizard.tipo,
            lugar: f.consultorio && esp.sede ? `${f.consultorio} (${esp.sede})` : `${esp.consultorio} (${esp.sede})`,
            notificarWhatsapp: wizard.notificarWhatsapp,
            correoConfirmacion: correo || undefined,
            atendidaPorId: esp.pasanteId,
          })),
        );

        const creadas = await citasApi.crearProtocolo(payloads);
        if (correo && wizard.guardarCorreoPaciente) {
          // Las citas ya están guardadas: un fallo aquí solo se avisa, no las deshace.
          await pacientesApi.update(wizard.pacienteId, { email: correo })
            .catch(() => toast.warning('Las citas se guardaron, pero no se pudo guardar el correo en el registro del paciente.'));
        }
        const estados = creadas.flatMap(({ confirmaciones }) => [
          ...(wizard.notificarWhatsapp ? [confirmaciones?.whatsapp] : []),
          ...(correo ? [confirmaciones?.email] : []),
        ]);
        const fallos = estados.filter((estado) => !estado || ['NO_ENVIADA', 'SIN_CONTACTO', 'SIMULADA'].includes(estado)).length;
        const pendientes = estados.filter((estado) => estado === 'PENDIENTE' || estado === 'ENVIANDO').length;
        const mensaje = creadas.length === 1 ? 'Se guardó 1 cita.' : `Se guardaron ${creadas.length} citas.`;
        const enCola = pendientes ? ` ${cantidadConUnidad(pendientes, 'confirmación', 'confirmaciones')} en cola.` : '';
        if (fallos) toast.warning(`${mensaje} ${cantidadConUnidad(fallos, 'confirmación', 'confirmaciones')} sin enviar.${enCola}`);
        else toast.success(`${mensaje}${enCola}`);
        onSuccess();
      } catch (error) {
        setWizardErrors({ fechas: error instanceof Error ? error.message : 'No se pudo guardar el protocolo' });
      } finally {
        enviando.current = false;
        setSaving(false);
      }
    },
    [wizard, validateStep3],
  );

  return {
    wizard,
    setWizard,
    wizardErrors,
    setWizardErrors,
    saving,
    totalCitasAgendadas,
    validateStep2,
    validateStep3,
    handleSaveAll,
    INITIAL_WIZARD,
  };
}
