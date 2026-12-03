---
name: neuroagenda-terminal
description: Usa esta skill antes de iniciar npm run dev, npm run start:dev, watchers, Docker Compose o cualquier proceso persistente o interactivo que pudiera bloquear la terminal del agente.
---

# Terminal sin esperas indefinidas

1. Distingue tareas finitas (build, lint, test) de servicios persistentes (Next.js, NestJS, Docker Compose y test watch). Da un timeout a las primeras y evita iniciar los segundos en primer plano. En pruebas usa el modo de una sola ejecución.
2. Verifica el puerto primero. Si el servicio correcto ya responde, reutilízalo. Si el puerto está ocupado por un proceso desconocido, no lo detengas; identifica el conflicto o coordina otro puerto.
3. Para un servicio local en Windows PowerShell 5.1, usa `Start-Process` con `-WorkingDirectory`, `-PassThru` y logs en el directorio temporal aprobado. Ejemplo para el frontend, desde la raíz del repo:

   ```powershell
   $frontend = (Resolve-Path -LiteralPath './frontend').Path
   $logDir = Join-Path $env:LOCALAPPDATA 'Temp/opencode'
   if (-not (Test-Path -LiteralPath $logDir -PathType Container)) { throw 'Directorio temporal no disponible' }
   $log = Join-Path $logDir ('neuroagenda-next-' + [guid]::NewGuid())
   $dev = Start-Process -FilePath $env:ComSpec -ArgumentList '/d /c npm run dev' -WorkingDirectory $frontend -RedirectStandardOutput "$log.out" -RedirectStandardError "$log.err" -PassThru
   @{ ProcessId = $dev.Id; Stdout = "$log.out"; Stderr = "$log.err" }
   ```

4. Verifica la ruta esperada con intentos limitados, un timeout corto por petición y un plazo total (por ejemplo, 45 segundos para la primera compilación). El frontend usa el puerto 3001; el backend usa el 3000. Un puerto abierto no garantiza que la ruta funcione. Si no está listo en plazo, consulta los logs y reporta el error; no esperes por tiempo indefinido ni reinicies en bucle.
5. Limpia únicamente el árbol de procesos que tú iniciaste cuando ya no haga falta (`taskkill /PID <PID-propio> /T`, con `/F` solo si es necesario). Si se pidió dejarlo activo, informa URL y PID. Para Compose usa modo separado y limita cualquier espera posterior; para CLI interactiva usa opciones no interactivas solo si están documentadas y son apropiadas.
