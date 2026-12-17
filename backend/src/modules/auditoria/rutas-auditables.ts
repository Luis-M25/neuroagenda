/**
 * Qué significa cada petición que modifica datos. El interceptor la usa para nombrar la acción y
 * para leer el registro afectado antes y después. Una prueba exige que toda ruta esté aquí o en
 * `RUTAS_SIN_REGISTRO`.
 */
export interface RutaAuditable {
  accion: string;
  entidad: string;
  /** Parámetro con el id afectado, `@respuesta` (alta) o `@actor` (la propia cuenta). */
  objetivo: string;
  /** Modelos de Prisma que forman el registro, con el campo que coincide con el id. */
  fuentes: Array<[modelo: string, campo: string]>;
  /** Campos que se anotan en «antes» aunque no cambien. */
  contexto?: string[];
  /** La petición puede devolver un registro que ya existía: el alta se anota una sola vez. */
  unaVez?: boolean;
}

type Fuentes = RutaAuditable['fuentes'];

const modeloDe = (entidad: string): Fuentes => [[entidad[0].toLowerCase() + entidad.slice(1), 'id']];
const ESPECIALISTA: Fuentes = [['especialista', 'usuarioId'], ['usuario', 'id']];
const CUENTA: Fuentes = [['usuario', 'id'], ['administracion', 'usuarioId']];
const porConsulta = (modelo: string): Fuentes => [[modelo, 'consultaId']];

const alta = (accion: string, entidad: string, fuentes = modeloDe(entidad)): RutaAuditable =>
  ({ accion, entidad, objetivo: '@respuesta', fuentes });
const sobre = (accion: string, entidad: string, objetivo = 'id', fuentes = modeloDe(entidad)): RutaAuditable =>
  ({ accion, entidad, objetivo, fuentes });
const soloAccion = (accion: string, entidad: string, objetivo = 'id') => sobre(accion, entidad, objetivo, []);

function crud(base: string, entidad: string, nombre: string): Record<string, RutaAuditable> {
  return {
    [`POST ${base}`]: alta(`CREAR_${nombre}`, entidad),
    [`PATCH ${base}/:id`]: sobre(`ACTUALIZAR_${nombre}`, entidad),
    [`DELETE ${base}/:id`]: sobre(`ELIMINAR_${nombre}`, entidad),
  };
}

export const RUTAS_SIN_REGISTRO = new Set([
  'POST auth/login', // el servicio registra el inicio de sesión
  'POST auth/refresh', // renovación automática, no es una acción de la persona
  'POST especialistas/validar-identificacion', // solo comprueba
  'PATCH notificaciones/leer-todas',
  'PATCH notificaciones/:id/leida',
  'POST whatsapp/webhook', // lo llama Meta, sin usuario
]);

const CUENTAS: Record<string, RutaAuditable> = {
  'POST admins': alta('CREAR_ADMIN', 'Administracion', CUENTA),
  'PATCH admins/:id': sobre('ACTUALIZAR_ADMIN', 'Usuario', 'id', CUENTA),
  'DELETE admins/:id': sobre('ELIMINAR_ADMIN', 'Administracion', 'id', CUENTA),
  'POST admins/auditores': alta('CREAR_AUDITOR', 'Usuario'),
  'DELETE admins/auditores/:id': sobre('ELIMINAR_AUDITOR', 'Usuario'),
  'POST admins/porteros': alta('CREAR_PORTERO', 'Usuario'),
  'DELETE admins/porteros/:id': sobre('ELIMINAR_PORTERO', 'Usuario'),
  'POST admins/enfermeros': alta('CREAR_ENFERMERO', 'Usuario'),
  'DELETE admins/enfermeros/:id': sobre('ELIMINAR_ENFERMERO', 'Usuario'),
  'PATCH usuarios/:id/disable': sobre('CAMBIAR_ESTADO_USUARIO', 'Usuario'),
  'POST usuarios/:id/reset-password': soloAccion('RESTABLECER_PASSWORD', 'Usuario'),
  'PATCH auth/change-password': soloAccion('CAMBIAR_CONTRASENA', 'Usuario', '@actor'),
  'POST auth/logout': soloAccion('CERRAR_SESION', 'Usuario', '@actor'),
  'PUT permisos/roles/:id/permisos': soloAccion('ACTUALIZAR_PERMISOS_ROL', 'Rol'),
};

const AGENDA: Record<string, RutaAuditable> = {
  'POST especialistas': alta('CREAR_ESPECIALISTA', 'Especialista', ESPECIALISTA),
  'PATCH especialistas/:id': sobre('ACTUALIZAR_ESPECIALISTA', 'Especialista', 'id', ESPECIALISTA),
  'PATCH especialistas/:id/estado': sobre('CAMBIAR_ESTADO_ESPECIALISTA', 'Especialista', 'id', ESPECIALISTA),
  'PATCH especialistas/estado': soloAccion('CAMBIAR_ESTADO_ESPECIALISTA', 'Especialista'),
  'POST especialistas/bloqueo-grupal': alta('CREAR_BLOQUEO_GRUPAL', 'BloqueoGrupal'),
  'PUT especialistas/bloqueo-grupal/:id': sobre('ACTUALIZAR_BLOQUEO_GRUPAL', 'BloqueoGrupal'),
  'DELETE especialistas/bloqueo-grupal/:id': sobre('ELIMINAR_BLOQUEO_GRUPAL', 'BloqueoGrupal'),
  'POST pasantes/especialista/:especialistaId': alta('CREAR_PASANTE', 'Pasante'),
  'PATCH pasantes/:id': sobre('ACTUALIZAR_PASANTE', 'Pasante'),
  'DELETE pasantes/:id': sobre('ELIMINAR_PASANTE', 'Pasante'),
  'POST horarios': alta('CREAR_HORARIO', 'HorarioEspecialista'),
  'POST horarios/batch': soloAccion('CREAR_HORARIOS', 'HorarioEspecialista'),
  'PATCH horarios/:id': sobre('ACTUALIZAR_HORARIO', 'HorarioEspecialista'),
  'PATCH horarios/:id/toggle': sobre('ACTIVAR_O_DESACTIVAR_HORARIO', 'HorarioEspecialista'),
  'DELETE horarios/:id': sobre('ELIMINAR_HORARIO', 'HorarioEspecialista'),
  'POST calendario/bloquear-dia': alta('BLOQUEAR_DIA', 'DiaBloqueado'),
  'PATCH calendario/bloquear-dia/:id': sobre('ACTUALIZAR_DIA_BLOQUEADO', 'DiaBloqueado'),
  'DELETE calendario/bloquear-dia/:id': sobre('ELIMINAR_DIA_BLOQUEADO', 'DiaBloqueado'),
  'POST citas': alta('CREAR_CITA', 'Cita'),
  'POST citas/protocolo': soloAccion('CREAR_PROTOCOLO_CITAS', 'Cita'),
  'PATCH citas/:id': sobre('EDITAR_CITA', 'Cita'),
  'PATCH citas/:id/estado': sobre('CAMBIAR_ESTADO_CITA', 'Cita'),
  'PATCH citas/:id/liberar-horario': sobre('LIBERAR_HORARIO', 'Cita'),
  'POST citas/:id/reagendar': { ...sobre('REAGENDAR_CITA', 'Cita'), contexto: ['fecha', 'horaInicio', 'horaFin'] },
  'POST citas/reagendar/masivo': soloAccion('REAGENDAR_CITAS_MASIVO', 'Cita'),
  'POST pacientes': alta('CREAR_PACIENTE', 'Paciente'),
  'PATCH pacientes/:id': sobre('ACTUALIZAR_PACIENTE', 'Paciente'),
  'POST pacientes/:id/bloquear': sobre('BLOQUEAR_PACIENTE', 'Paciente'),
  'POST pacientes/:id/desbloquear': sobre('DESBLOQUEAR_PACIENTE', 'Paciente'),
  'POST pacientes/:id/cancelar-protocolo': soloAccion('CANCELAR_PROTOCOLO', 'Paciente'),
  ...crud('consultorios', 'Consultorio', 'CONSULTORIO'),
  ...crud('sedes', 'Sede', 'SEDE'),
  ...crud('especialidades', 'Especialidad', 'ESPECIALIDAD'),
  ...crud('seguros', 'Seguro', 'SEGURO'),
  ...crud('feriados', 'Feriado', 'FERIADO'),
  'POST whatsapp/test': soloAccion('ENVIAR_PRUEBA_WHATSAPP', 'Notificacion'),
};

const CONSULTA = 'hce/consulta/:id';

const CLINICAS: Record<string, RutaAuditable> = {
  'POST enfermero/hce/:citaId/signos-vitales': alta('REGISTRAR_SIGNOS_VITALES', 'SignoVital'),
  'POST enfermero/hce/:citaId/alergias': alta('REGISTRAR_ALERGIA', 'Alergia'),
  'POST enfermero/hce/:citaId/antecedentes': alta('REGISTRAR_ANTECEDENTE', 'Antecedente'),
  'POST enfermero/hce/:citaId/finalizar': sobre('FINALIZAR_TRIAJE', 'Cita', 'citaId'),
  'POST auditor/hce/:consultaId/revisar': alta('REVISAR_HC', 'AuditoriaHCRevision'),
  'POST hce/consulta': { ...alta('CREAR_CONSULTA', 'ConsultaHCE'), unaVez: true },
  [`PATCH ${CONSULTA}`]: sobre('ACTUALIZAR_CONSULTA', 'ConsultaHCE'),
  [`POST ${CONSULTA}/firmar`]: sobre('FIRMAR_CONSULTA', 'ConsultaHCE'),
  [`POST ${CONSULTA}/pdf/regenerar`]: soloAccion('REGENERAR_PDF_CONSULTA', 'ConsultaHCE'),
  [`PATCH ${CONSULTA}/evaluacion-especializada`]: sobre('ACTUALIZAR_EVALUACION_ESPECIALIZADA', 'EvaluacionEspecializada', 'id', porConsulta('evaluacionEspecializada')),
  [`POST ${CONSULTA}/diagnostico`]: alta('AGREGAR_DIAGNOSTICO', 'Diagnostico'),
  'PATCH hce/diagnostico/:id/confirmar': sobre('CONFIRMAR_DIAGNOSTICO', 'Diagnostico'),
  'DELETE hce/diagnostico/:id': sobre('ELIMINAR_DIAGNOSTICO', 'Diagnostico'),
  [`POST ${CONSULTA}/prescripcion`]: alta('AGREGAR_PRESCRIPCION', 'Prescripcion'),
  'DELETE hce/prescripcion/:id': sobre('ELIMINAR_PRESCRIPCION', 'Prescripcion'),
  [`POST ${CONSULTA}/evolucion`]: alta('AGREGAR_EVOLUCION', 'Evolucion'),
  [`POST ${CONSULTA}/pedido`]: alta('AGREGAR_PEDIDO', 'PedidoExamen'),
  'DELETE hce/pedido/:id': sobre('ELIMINAR_PEDIDO', 'PedidoExamen'),
  'PATCH hce/pedido/:id/resultado': sobre('ACTUALIZAR_RESULTADO_PEDIDO', 'PedidoExamen'),
  'POST hce/pedido/:id/resultado/archivo': sobre('ADJUNTAR_RESULTADO_PEDIDO', 'PedidoExamen'),
  [`POST ${CONSULTA}/indicacion`]: alta('AGREGAR_INDICACION', 'Indicacion'),
  'DELETE hce/indicacion/:id': sobre('ELIMINAR_INDICACION', 'Indicacion'),
  [`POST ${CONSULTA}/examenes`]: soloAccion('REGISTRAR_EXAMEN', 'ExamenComplementario'),
  [`POST ${CONSULTA}/examen`]: alta('SUBIR_EXAMEN', 'ExamenComplementario'),
  [`POST ${CONSULTA}/examenes/resultado`]: alta('GUARDAR_RESULTADO_EXAMEN', 'ExamenComplementario'),
  [`POST ${CONSULTA}/consentimientos`]: alta('AGREGAR_CONSENTIMIENTO', 'Consentimiento'),
  'DELETE hce/consentimiento/:id': sobre('ELIMINAR_CONSENTIMIENTO', 'Consentimiento'),
  [`POST ${CONSULTA}/examen-mental`]: sobre('GUARDAR_EXAMEN_MENTAL', 'ExamenMental', 'id', porConsulta('examenMental')),
  [`POST ${CONSULTA}/historia-familiar`]: sobre('GUARDAR_HISTORIA_FAMILIAR', 'HistoriaFamiliar', 'id', porConsulta('historiaFamiliar')),
  [`POST ${CONSULTA}/eval-neuroconductual`]: sobre('GUARDAR_EVALUACION_NEUROCONDUCTUAL', 'EvaluacionNeuroconductual', 'id', porConsulta('evaluacionNeuroconductual')),
  [`POST ${CONSULTA}/eval-neuropsicometrica`]: sobre('GUARDAR_EVALUACION_NEUROPSICOMETRICA', 'EvaluacionNeuropsicometrica', 'id', porConsulta('evaluacionNeuropsicometrica')),
  [`POST ${CONSULTA}/discusion-diagnostica`]: sobre('GUARDAR_DISCUSION_DIAGNOSTICA', 'DiscusionDiagnostica', 'id', porConsulta('discusionDiagnostica')),
  [`POST ${CONSULTA}/optometria`]: sobre('GUARDAR_OPTOMETRIA', 'OptometriaInforme', 'id', porConsulta('optometriaInforme')),
  [`POST ${CONSULTA}/plan-tratamiento`]: alta('CREAR_PLAN_TRATAMIENTO', 'PlanTratamientoNeuropsi'),
  'PATCH hce/plan-tratamiento/:id': sobre('ACTUALIZAR_PLAN_TRATAMIENTO', 'PlanTratamientoNeuropsi'),
  'POST hce/plan-tratamiento/:id/extension': sobre('EXTENDER_PLAN_TRATAMIENTO', 'PlanTratamientoNeuropsi'),
  'POST hce/plan-tratamiento/:id/finalizar': sobre('FINALIZAR_PLAN_TRATAMIENTO', 'PlanTratamientoNeuropsi'),
  [`POST ${CONSULTA}/receta`]: alta('EMITIR_RECETA', 'Receta'),
  [`POST ${CONSULTA}/certificado`]: alta('EMITIR_CERTIFICADO', 'CertificadoMedico'),
  'POST hce/paciente/:id/signo-vital': alta('REGISTRAR_SIGNOS_VITALES', 'SignoVital'),
  'POST hce/paciente/:id/vacunas': alta('REGISTRAR_VACUNA', 'Vacuna'),
  'POST hce/paciente/:id/alergias': alta('REGISTRAR_ALERGIA', 'Alergia'),
  'DELETE hce/alergia/:id': sobre('ELIMINAR_ALERGIA', 'Alergia'),
  'POST hce/paciente/:id/habitos': alta('REGISTRAR_HABITO', 'Habito'),
  'DELETE hce/habito/:id': sobre('ELIMINAR_HABITO', 'Habito'),
  'POST hce/paciente/:id/antecedentes': alta('REGISTRAR_ANTECEDENTE', 'Antecedente'),
  'POST hce/paciente/:id/ocupacion-escolaridad': alta('GUARDAR_OCUPACION_ESCOLARIDAD', 'HceOcupacionEscolaridad'),
  'POST hce/paciente/:id/actividad-funcional': alta('GUARDAR_ACTIVIDAD_FUNCIONAL', 'HceActividadFuncional'),
  'POST hce/paciente/:id/ocupacion-escolaridad-nino': alta('GUARDAR_OCUPACION_ESCOLARIDAD', 'HceOcupacionEscolaridadNino'),
  'POST hce/paciente/:id/actividad-funcional-nino': alta('GUARDAR_ACTIVIDAD_FUNCIONAL', 'HceActividadFuncionalNino'),
  'PUT hce/paciente/:id/historial-ocupacional': soloAccion('ACTUALIZAR_MODULO_HCE', 'Paciente'),
  'PUT hce/paciente/:id/actividad-funcional-unificada': soloAccion('ACTUALIZAR_MODULO_HCE', 'Paciente'),
  'POST hce/paciente/:id/alta': alta('DAR_ALTA_ESPECIALIDAD', 'AltaEspecialidad'),
  'POST hce/derivaciones': alta('CREAR_DERIVACION', 'Derivacion'),
  'PATCH hce/derivacion-destino/:id/programar': sobre('PROGRAMAR_DERIVACION', 'DerivacionDestino'),
};

const CONFIGURACION_HCE: Record<string, RutaAuditable> = {
  'POST hce/medicamentos': alta('CREAR_MEDICAMENTO', 'MedicamentoCatalogo'),
  'PUT hce/medicamentos/:id': sobre('ACTUALIZAR_MEDICAMENTO', 'MedicamentoCatalogo'),
  'PATCH hce/medicamentos/:id/estado': sobre('CAMBIAR_ESTADO_MEDICAMENTO', 'MedicamentoCatalogo'),
  'PUT hce/admin/plantilla-modulos': soloAccion('ACTUALIZAR_PLANTILLA_MODULOS', 'PlantillaModulosHCE'),
  'PATCH hce/admin/especialidad/:especialidad/modulos': soloAccion('ACTUALIZAR_MODULOS_ESPECIALIDAD', 'EspecialidadModuloHCE', 'especialidad'),
  'POST hce/admin/especialidad/:especialidad/inicializar-modulos': soloAccion('INICIALIZAR_MODULOS_ESPECIALIDAD', 'EspecialidadModuloHCE', 'especialidad'),
  'PATCH hce/admin/privacidad-diagnosticos/:especialidad': sobre('ACTUALIZAR_PRIVACIDAD_DIAGNOSTICOS', 'HcePrivacidadConfig', 'especialidad', [['hcePrivacidadConfig', 'especialidad']]),
  'POST hce/config': alta('GUARDAR_CONFIGURACION_FORMULARIO', 'HceFormConfig'),
  'DELETE hce/config/:id': sobre('ELIMINAR_CONFIGURACION_FORMULARIO', 'HceFormConfig'),
  'POST hce/templates': alta('CREAR_PLANTILLA_TEXTO', 'TemplateHCE'),
  'PATCH hce/templates/:id': sobre('ACTUALIZAR_PLANTILLA_TEXTO', 'TemplateHCE'),
  'DELETE hce/templates/:id': sobre('ELIMINAR_PLANTILLA_TEXTO', 'TemplateHCE'),
};

export const RUTAS_AUDITABLES: Record<string, RutaAuditable> = { ...CUENTAS, ...AGENDA, ...CLINICAS, ...CONFIGURACION_HCE };

/** Cómo leer cada tipo de registro, deducido de las rutas que lo modifican. */
export const FUENTES_POR_ENTIDAD: Record<string, Fuentes> = { Rol: modeloDe('Rol') };
for (const { entidad, fuentes } of Object.values(RUTAS_AUDITABLES)) {
  if (fuentes.length) FUENTES_POR_ENTIDAD[entidad] ??= fuentes;
}

/** Finalizar el triaje solo cambia el estado de la cita: no lleva contenido clínico. */
export const esRutaClinica = (clave: string) =>
  clave in CLINICAS && clave !== 'POST enfermero/hce/:citaId/finalizar';
