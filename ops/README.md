# CI/CD de NeuroAgenda

El push a `fix/mvp-cierre` ejecuta `.github/workflows/ci.yml`. Las pruebas usan PostgreSQL desechable y cuentas ficticias. Cuando CI termina correctamente, `.github/workflows/cd.yml` activa `neuroagenda-deploy.service` por SSH y compara el SHA activo con el aprobado. El temporizador del servidor también comprueba GitHub cada dos minutos. En ambos casos, el servicio solo activa el SHA actual de la rama si su ejecución de tipo `push` terminó correctamente.

El flujo de GitHub usa los secretos `TS_AUTHKEY`, `ZAMVERA_HOST`, `ZAMVERA_USER` y `ZAMVERA_CD_SSH_KEY`. La última es una clave privada dedicada, sin frase de paso. En `~/.ssh/authorized_keys`, su clave pública se instala con `restrict` y un comando obligatorio que inicia `neuroagenda-deploy.service` y lee `deployed.sha`. El flujo verifica la clave pública del servidor fijada en `cd.yml`.

Los archivos privados viven en `~/.local/share/neuroagenda/shared/` (`backend.env`, `frontend.env.production`, `config.yml` y la carpeta `uploads`). Los PDF privados conservan su depósito configurado. Cada versión instala las dependencias de sus lockfiles, se compila antes de activarse y restaura la versión anterior si falla la comprobación de los servicios.

`backend.env` define `UPLOADS_DIR=/home/zamvera/.local/share/neuroagenda/shared/uploads`: las rutas de PDF y adjuntos que se guardan en la base apuntan a esa carpeta y no a la de cada versión. Por eso, tras cada despliegue correcto, el script borra las versiones antiguas y conserva la activa, la anterior y las más recientes (`versiones_conservadas`). Si GitHub no responde al consultar el CI, el script termina sin error y el temporizador lo reintenta a los dos minutos.

El despliegue comprueba el estado de Prisma. Si hay migraciones pendientes, primero se requiere respaldo y aplicación aprobada en producción; después se debe reejecutar la corrida original de CI para reintentar la publicación.

La comprobación `/api/v1/health/ready` requiere que PostgreSQL responda y que el usuario del backend tenga acceso de lectura y escritura a `backend/uploads` y a `HCE_EXAMENES_BUCKET_DIR` (o su depósito predeterminado). Ambos directorios deben existir antes del primer despliegue. La unidad ejecuta la copia instalada en `~/.local/share/neuroagenda/deploy-production.sh`; esa copia debe incluir la nueva sonda para usarla.

En el servidor:

```sh
systemctl --user status neuroagenda-deploy.timer
journalctl --user -u neuroagenda-deploy.service -n 60
cat ~/.local/share/neuroagenda/deployed.sha
git -C ~/neuroagenda rev-parse HEAD
```

El servicio PostgreSQL del CI descarga la imagen oficial desde su espejo de ECR Public, porque Docker Hub limita las descargas anónimas desde los runners compartidos.

## Configuración del servidor

- **Node.js 26 de NodeSource**, la misma versión mayor que el CI y `.nvmrc`. La fuente está en `/etc/apt/sources.list.d/nodesource.sources` (`node_26.x`), con la llave en `/etc/apt/keyrings/nodesource.asc` y la prioridad en `/etc/apt/preferences.d/nodesource-nodejs`. Para cambiar de versión mayor se edita la fuente. `npm` viene incluido; no se usan los paquetes `nodejs` ni `npm` de Ubuntu.
- **Solo nginx atiende desde fuera.** El backend escucha en `127.0.0.1:3000` (`HOST=127.0.0.1` en `backend.env`) y el frontend en `127.0.0.1:3001`, con `next start -H 127.0.0.1` en `/etc/systemd/system/neuroagenda-frontend.service.d/solo-local.conf`.
- **Tamaño de los envíos:** `/etc/nginx/conf.d/neuroagenda-tamano-cuerpo.conf` fija `client_max_body_size 26m`. El backend admite archivos de hasta 25 MB, pero nginx corta en 1 MB si no se configura.
- **Acceso público:** un túnel rápido de cloudflared, cuya dirección `*.trycloudflare.com` cambia cada vez que se reinicia cloudflared o el servidor. Para producción hace falta un dominio fijo.
- **Respaldo diario:** `neuroagenda-db-backup.timer` guarda `pg_dump` y `pg_dumpall --globals-only` en `/var/backups/postgres`, con archivos de `root` en modo 600, y borra los antiguos según su edad. Para producción le faltan:
  - una copia cifrada fuera del servidor;
  - incluir `shared/uploads` y el depósito de exámenes, que la recuperación clínica de abajo necesita.

## Ensayo de recuperación clínica

La copia clínica incluye PostgreSQL, el **contenido** del destino de `shared/uploads` (no solo el enlace) y el depósito privado de exámenes. Captura los tres con las escrituras pausadas o con un mecanismo de instantáneas coherentes. Conserva la fecha, el SHA del aplicativo, un manifiesto de integridad y la ubicación original de los archivos.

1. En un entorno aislado y con datos sintéticos, toma un volcado con `pg_dump --format=custom` y archiva ambos directorios. Registra los SHA-256 del PDF firmado, del examen privado y de los archivos de respaldo.
2. Restaura el volcado con `pg_restore --exit-on-error` en una **base nueva y vacía**. Extrae los archivos en directorios del entorno de recuperación y apunta el backend a ellos.
3. Comprueba que el especialista puede abrir la consulta y descargar el PDF firmado y el examen. Compara ambos SHA-256 con el manifiesto, y comprueba que otro especialista no puede descargarlos. Las rutas históricas pueden ser absolutas; preserva el contenido de las versiones antiguas referenciadas por la base.
4. Registra cuánto tardó la restauración y la antigüedad del respaldo verificado. Un resultado `success` del temporizador valida la ejecución, pero por sí solo no confirma los archivos incluidos ni que puedan restaurarse.

Los documentos históricos sin una copia de los datos firmados requieren el PDF original. Una regeneración a partir de una copia firmada recupera el contenido; para conservar los bytes originales se restaura el archivo del respaldo.

## Confirmaciones de citas

La migración `20261213000000_confirmaciones_cita` crea la tabla de envíos. Cada confirmación se guarda con su cita y se procesa en segundo plano. Los reintentos son limitados y el correo de un solo uso se borra de la cola al terminar el envío; no se añade como contacto del paciente. Para WhatsApp, configura el webhook de Meta y su secreto de firma. «Aceptada por el proveedor» indica envío aceptado; «Entregada» requiere el aviso firmado de Meta. SMTP informa aceptación, no llegada al buzón.

Una respuesta perdida del proveedor puede dar lugar a un reintento después de que este haya aceptado el mensaje. La aplicación concilia los estados de WhatsApp con la referencia del envío y no reenvía cuando ya conoce la aceptación o la entrega.
