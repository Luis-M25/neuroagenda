BEGIN;

-- El código desplegado ya no usa estas tablas; sus datos permisos efectivos
-- fueron migrados a roles MIGRADO_* en 20261216200000_permisos_por_rol.
DROP TABLE "UsuarioPermiso";
DROP TABLE "PermisosAdmin";

COMMIT;