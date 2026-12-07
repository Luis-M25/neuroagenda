# CI/CD de NeuroAgenda

El push a `fix/mvp-cierre` ejecuta `.github/workflows/ci.yml`. Las pruebas usan PostgreSQL desechable y cuentas ficticias. El servidor comprueba el resultado cada dos minutos: solo activa el SHA actual de la rama si su ejecución de tipo `push` terminó correctamente. GitHub no necesita una llave del servidor.

Los archivos privados viven en `~/.local/share/neuroagenda/shared/` (`backend.env`, `frontend.env.production`, `config.yml` y el enlace `uploads`). Los PDF privados conservan su depósito configurado. Cada versión instala las dependencias de sus lockfiles, se compila antes de activarse y restaura la versión anterior si falla la comprobación de los servicios. Las versiones se conservan porque los PDF históricos pueden apuntar a sus rutas.

El despliegue comprueba el estado de Prisma. Si hay migraciones pendientes, primero se requiere respaldo y aplicación aprobada en producción; después se debe reejecutar la corrida original de CI para reintentar la publicación.

En el servidor:

```sh
systemctl --user status neuroagenda-deploy.timer
journalctl --user -u neuroagenda-deploy.service -n 60
cat ~/.local/share/neuroagenda/deployed.sha
git -C ~/neuroagenda rev-parse HEAD
```
