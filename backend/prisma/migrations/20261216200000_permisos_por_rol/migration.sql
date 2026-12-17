BEGIN;

ALTER TABLE "Rol" ADD COLUMN "sustituyePermisos" BOOLEAN NOT NULL DEFAULT false;

-- Catálogo inicial para instalaciones nuevas. No se reemplazan configuraciones existentes.
INSERT INTO "Permiso" (id, clave, nombre, categoria, "updatedAt")
SELECT 'permiso_' || clave, clave, nombre, categoria, CURRENT_TIMESTAMP
FROM (VALUES
  ('ver_especialistas', 'Ver especialistas', 'Especialistas'),
  ('crear_especialista', 'Crear especialistas', 'Especialistas'),
  ('editar_especialista', 'Editar especialistas', 'Especialistas'),
  ('deshabilitar_especialista', 'Cambiar estado de agenda del especialista', 'Especialistas'),
  ('configurar_horarios', 'Configurar horarios', 'Especialistas'),
  ('configurar_bloqueos_especialista', 'Configurar bloqueos individuales', 'Especialistas'),
  ('bloqueo_grupal_especialistas', 'Configurar bloqueos grupales', 'Especialistas'),
  ('bloqueo_por_especialidad', 'Configurar bloqueos por especialidad', 'Especialistas'),
  ('ver_pacientes', 'Ver pacientes', 'Pacientes'),
  ('crear_paciente', 'Crear pacientes', 'Pacientes'),
  ('editar_paciente', 'Editar pacientes', 'Pacientes'),
  ('bloquear_paciente', 'Bloquear pacientes', 'Pacientes'),
  ('ver_inasistencias', 'Ver inasistencias', 'Inasistencias'),
  ('cancelar_protocolo', 'Cancelar protocolo', 'Inasistencias'),
  ('marcar_no_asistio', 'Marcar inasistencia', 'Inasistencias'),
  ('ver_todas_las_citas', 'Ver las citas del sistema', 'Citas'),
  ('crear_cita', 'Crear citas', 'Citas'),
  ('editar_cita', 'Editar citas', 'Citas'),
  ('cancelar_cita', 'Cancelar citas', 'Citas'),
  ('reagendar_cita', 'Reagendar citas', 'Citas'),
  ('reasignar_cita', 'Reasignar citas', 'Citas'),
  ('reasignar_horario', 'Reasignar horarios', 'Citas'),
  ('ver_calendario', 'Ver calendario', 'Calendario'),
  ('configurar_dia_bloqueado', 'Configurar días bloqueados', 'Calendario'),
  ('ver_reportes', 'Ver reportes', 'Reportes'),
  ('gestionar_administradores', 'Gestionar administradores', 'Administración'),
  ('gestionar_permisos', 'Gestionar permisos por rol', 'Administración'),
  ('crear_portero', 'Crear porteros', 'Administración'),
  ('ver_hce', 'Ver historia clínica', 'HCE'),
  ('crear_hce', 'Crear historia clínica', 'HCE'),
  ('editar_hce', 'Editar historia clínica', 'HCE'),
  ('cerrar_hce', 'Cerrar historia clínica', 'HCE'),
  ('firmar_hce', 'Firmar historia clínica', 'HCE'),
  ('firmar_digitalmente', 'Firmar y generar PDF clínico', 'HCE'),
  ('revisar_hce', 'Revisar historia clínica', 'HCE'),
  ('gestionar_modulos_hce', 'Configurar módulos de HCE', 'HCE'),
  ('gestionar_seguros', 'Gestionar seguros', 'Catálogos'),
  ('gestionar_sedes', 'Gestionar sedes y consultorios', 'Catálogos'),
  ('gestionar_especialidades', 'Gestionar especialidades', 'Catálogos'),
  ('cambiar_estado_espera', 'Cambiar cita a en espera', 'Auxiliares'),
  ('ver_mis_citas', 'Ver mis citas', 'Auxiliares'),
  ('ver_mis_horarios', 'Ver mis horarios', 'Auxiliares'),
  ('ver_mis_pacientes', 'Ver mis pacientes', 'Auxiliares'),
  ('crear_usuarios', 'Crear usuarios de apoyo', 'Administración')
) AS catalogo(clave, nombre, categoria)
ON CONFLICT (clave) DO NOTHING;

-- Roles base para instalaciones nuevas. Los roles existentes conservan sus permisos.
WITH nuevos AS (
  INSERT INTO "Rol" (id, clave, nombre, "updatedAt")
  SELECT 'rol_' || lower(clave), clave, nombre, CURRENT_TIMESTAMP
  FROM (VALUES
    ('ADMIN', 'Administrador'), ('ADMISION_PRINCIPAL', 'Admisión principal'), ('ADMISION', 'Admisión'),
    ('ESPECIALISTA', 'Especialista'), ('ENFERMERO', 'Enfermería'), ('AUDITOR', 'Auditoría'), ('PORTERO', 'Portería')
  ) AS roles(clave, nombre)
  ON CONFLICT (clave) DO NOTHING
  RETURNING id, clave
)
INSERT INTO "RolPermiso" ("rolId", "permisoId")
SELECT n.id, p.id
FROM nuevos n CROSS JOIN "Permiso" p
WHERE n.clave IN ('ADMIN', 'ADMISION_PRINCIPAL')
   OR CASE n.clave
    WHEN 'ADMISION' THEN p.clave IN (
      'ver_especialistas', 'ver_pacientes', 'crear_paciente', 'editar_paciente', 'bloquear_paciente',
      'ver_todas_las_citas', 'crear_cita', 'editar_cita', 'cancelar_cita', 'reagendar_cita',
      'marcar_no_asistio', 'ver_calendario', 'ver_inasistencias', 'ver_reportes', 'ver_hce', 'reasignar_horario'
    )
    WHEN 'ESPECIALISTA' THEN p.clave IN (
      'ver_mis_citas', 'ver_calendario', 'ver_mis_horarios', 'ver_mis_pacientes', 'ver_hce',
      'crear_hce', 'editar_hce', 'cerrar_hce', 'firmar_hce', 'firmar_digitalmente'
    )
    WHEN 'ENFERMERO' THEN p.clave IN ('ver_calendario', 'ver_todas_las_citas', 'crear_hce', 'editar_hce', 'cambiar_estado_espera')
    WHEN 'AUDITOR' THEN p.clave IN ('ver_calendario', 'ver_hce', 'revisar_hce')
    WHEN 'PORTERO' THEN p.clave IN ('ver_calendario', 'cambiar_estado_espera')
    ELSE false
   END;

-- Los permisos individuales pasan a roles con su propia asignación de permisos.
-- Las asignaciones originales se conservan para las reglas de acceso por función.
CREATE TEMP TABLE permisos_migrados ON COMMIT DROP AS
WITH actuales AS (
  SELECT u.id AS usuario_id, u.rol,
    ARRAY(
      SELECT DISTINCT rp."permisoId" FROM "UsuarioRol" ur
      JOIN "RolPermiso" rp ON rp."rolId" = ur."rolId"
      WHERE ur."usuarioId" = u.id ORDER BY rp."permisoId"
    ) AS desde_roles
  FROM "Usuario" u
  WHERE u.rol NOT IN ('ADMIN', 'ADMISION_PRINCIPAL')
    AND NOT EXISTS (
      SELECT 1 FROM "UsuarioRol" ur JOIN "Rol" r ON r.id = ur."rolId"
      WHERE ur."usuarioId" = u.id AND r.clave = 'ADMIN'
    )
),
equivalencias(casilla, permiso) AS (
  VALUES
    ('verEspecialistas', 'ver_especialistas'), ('crearEspecialista', 'crear_especialista'),
    ('editarEspecialista', 'editar_especialista'), ('deshabilitarEspecialista', 'deshabilitar_especialista'),
    ('bloquearEspecialistaGrupal', 'bloqueo_grupal_especialistas'),
    ('bloquearEspecialistaGrupal', 'bloqueo_por_especialidad'),
    ('bloquearEspecialistaGrupal', 'configurar_bloqueos_especialista'),
    ('verPacientes', 'ver_pacientes'), ('crearPaciente', 'crear_paciente'),
    ('editarPaciente', 'editar_paciente'), ('bloquearPaciente', 'bloquear_paciente'),
    ('verInasistenciasPaciente', 'ver_inasistencias'),
    ('verTodasCitas', 'ver_todas_las_citas'), ('crearCita', 'crear_cita'), ('editarCita', 'editar_cita'),
    ('cancelarCita', 'cancelar_cita'), ('reagendarCita', 'reagendar_cita'), ('marcarNoAsistio', 'marcar_no_asistio'),
    ('verCalendario', 'ver_calendario'), ('verReportes', 'ver_reportes'),
    ('gestionarAdmins', 'gestionar_administradores'), ('gestionarPermisos', 'gestionar_permisos'),
    ('verHistoriaClinica', 'ver_hce'), ('editarHistoriaClinica', 'editar_hce'),
    ('gestionarModulosHCE', 'gestionar_modulos_hce')
),
efectivos AS (
  SELECT a.*,
    ARRAY(
      (SELECT unnest(a.desde_roles)
       UNION
       SELECT up."permisoId" FROM "UsuarioPermiso" up WHERE up."usuarioId" = a.usuario_id AND up.granted
       UNION
       SELECT p.id FROM "Administracion" adm
       JOIN "PermisosAdmin" pa ON pa."administracionId" = adm.id
       JOIN equivalencias eq ON to_jsonb(pa) -> eq.casilla = 'true'::jsonb
       JOIN "Permiso" p ON p.clave = eq.permiso
       WHERE adm."usuarioId" = a.usuario_id)
      EXCEPT
      (SELECT up."permisoId" FROM "UsuarioPermiso" up WHERE up."usuarioId" = a.usuario_id AND NOT up.granted)
      ORDER BY 1
    ) AS permisos
  FROM actuales a
)
SELECT usuario_id, rol, permisos, md5(jsonb_build_array(rol, permisos)::text) AS grupo
FROM efectivos
WHERE permisos <> desde_roles;

INSERT INTO "Rol" (id, clave, nombre, descripcion, "sustituyePermisos", "updatedAt")
SELECT DISTINCT 'rol_migrado_' || grupo, 'MIGRADO_' || grupo,
  'Permisos migrados de ' || rol || ' (' || left(grupo, 8) || ')',
  'Permisos de cuentas que tenían excepciones al rol general.', true, CURRENT_TIMESTAMP
FROM permisos_migrados;

INSERT INTO "RolPermiso" ("rolId", "permisoId")
SELECT DISTINCT 'rol_migrado_' || grupo, unnest(permisos) FROM permisos_migrados;

INSERT INTO "UsuarioRol" ("usuarioId", "rolId")
SELECT usuario_id, 'rol_migrado_' || grupo FROM permisos_migrados;

-- Los permisos individuales ya están representados en roles MIGRADO_*.
-- Las tablas antiguas se conservan hasta desplegar esta versión y se retiran después,
-- para no romper el código anterior durante la ventana de despliegue.

COMMIT;
