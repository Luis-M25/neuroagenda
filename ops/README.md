# CI/CD de NeuroAgenda

El push a `fix/mvp-cierre` ejecuta `.github/workflows/ci.yml`. Las pruebas usan PostgreSQL desechable y cuentas ficticias. El servidor comprueba el resultado cada dos minutos: solo activa el SHA actual de la rama si su ejecución de tipo `push` terminó correctamente. GitHub no necesita una llave del servidor.

Los archivos privados viven en `~/.local/share/neuroagenda/shared/` (`backend.env`, `frontend.env.production`, `config.yml` y el enlace `uploads`). Los PDF privados conservan su depósito configurado. Cada versión instala las dependencias de sus lockfiles, se compila antes de activarse y restaura la versión anterior si falla la comprobación de los servicios. Las versiones se conservan porque los PDF históricos pueden apuntar a sus rutas.

El despliegue comprueba el estado de Prisma. Si hay migraciones pendientes, primero se requiere respaldo y aplicación aprobada en producción; después se debe reejecutar la corrida original de CI para reintentar la publicación.

La comprobación `/api/v1/health/ready` requiere que PostgreSQL responda y que el usuario del backend tenga acceso de lectura y escritura a `backend/uploads` y a `HCE_EXAMENES_BUCKET_DIR` (o su depósito predeterminado). Ambos directorios deben existir antes del primer despliegue. La unidad ejecuta la copia instalada en `~/.local/share/neuroagenda/deploy-production.sh`; esa copia debe incluir la nueva sonda para usarla.

En el servidor:

```sh
systemctl --user status neuroagenda-deploy.timer
journalctl --user -u neuroagenda-deploy.service -n 60
cat ~/.local/share/neuroagenda/deployed.sha
git -C ~/neuroagenda rev-parse HEAD
```

## Ensayo de recuperación clínica

La copia clínica incluye PostgreSQL, el **contenido** del destino de `shared/uploads` (no solo el enlace) y el depósito privado de exámenes. Captura los tres con las escrituras pausadas o con un mecanismo de instantáneas coherentes. Conserva la fecha, el SHA del aplicativo, un manifiesto de integridad y la ubicación original de los archivos.

1. En un entorno aislado y con datos sintéticos, toma un volcado con `pg_dump --format=custom` y archiva ambos directorios. Registra los SHA-256 del PDF firmado, del examen privado y de los archivos de respaldo.
2. Restaura el volcado con `pg_restore --exit-on-error` en una **base nueva y vacía**. Extrae los archivos en directorios del entorno de recuperación y apunta el backend a ellos.
3. Comprueba que el especialista puede abrir la consulta y descargar el PDF firmado y el examen. Compara ambos SHA-256 con el manifiesto, y comprueba que otro especialista no puede descargarlos. Las rutas históricas pueden ser absolutas; preserva el contenido de las versiones antiguas referenciadas por la base.
4. Registra cuánto tardó la restauración y la antigüedad del respaldo verificado. Un resultado `success` del temporizador valida la ejecución, pero por sí solo no confirma los archivos incluidos ni que puedan restaurarse.
