# AGENTS.md — Sistema de Agendamiento de Citas Médicas

## Project overview

NestJS 12 (backend) + Next.js 16 App Router con React 19 (frontend) + Prisma 7 + PostgreSQL en dev y prod (el schema solo declara provider postgresql). Instituto de Neurociencias, Ecuador.

Node 26 para desarrollo, CI y el servidor (`.nvmrc`; en el servidor, de NodeSource). Las pruebas del backend necesitan Node 24.9 o superior porque NestJS 12 es solo ESM.

Prisma 7: ejecuta `npm run prisma:generate` antes de compilar. El cliente se genera en `backend/src/generated/` (ignorado por git) y se importa desde ahí, no desde `@prisma/client`. La conexión está en `backend/src/common/prisma-adaptador.ts`. Para detectar duplicados y conflictos usa `backend/src/common/errores-prisma.ts`; no compares códigos `P2002`/`P2034` a mano.

## Critical commands

```bash
# Raíz
npm run check:file-lines   # límite de 350 líneas por archivo JS/TS nuevo

# Backend (workdir: backend)
npm run typecheck          # tsc --noEmit (el backend no tiene lint)
npm run build              # nest build
npm run start:dev          # dev con watch (puerto 3000)
npm test                   # jest unitarias (node --experimental-vm-modules)
npm run prisma:migrate:test  # aplica migraciones a TEST_DATABASE_URL (el nombre de la BD debe contener «test»)
npm run test:integration   # requiere TEST_DATABASE_URL (BD desechable)
npx prisma migrate deploy  # aplica migraciones a DATABASE_URL (PostgreSQL)
npm run prisma:seed        # tsx prisma/seed.ts && tsx prisma/seed-feriados-ecuador.ts

# Frontend (workdir: frontend)
npm run dev                # next dev (puerto 3001)
npm run build              # next build
npm test                   # jest
npm run lint               # eslint src (CI exige --max-warnings=0)
npm run test:e2e           # Playwright; usa TEST_DATABASE_URL
```

## Reglas operativas para agentes

- **Terminal:** antes de iniciar `npm run dev`, `npm run start:dev`, un watcher u otro proceso persistente, carga `neuroagenda-terminal`. Ejecuta el servicio en segundo plano o reutiliza una instancia existente del proyecto. Espera una respuesta del puerto o ruta con plazo fijo, no la salida del proceso. Usa un timeout también para tareas finitas.
- **Arquitectura:** al crear o refactorizar código carga `neuroagenda-calidad-codigo`. Mantén hasta **350 líneas físicas** por archivo JS/TS nuevo. Los archivos existentes que ya superan el límite no deben crecer. Después de editar JS/TS, ejecuta `npm run check:file-lines` desde la raíz.
- **Depuración y cambios:** si hay un fallo, carga `neuroagenda-depuracion`; si vas a editar varios archivos o refactorizar, carga `neuroagenda-cambios-seguros`. Conserva cambios ajenos y ejecuta las comprobaciones relevantes.

## Flujo de entrega y migraciones

- Todo cambio va por PR contra `fix/mvp-cierre`. Cuando el CI de un push a esa rama termina en verde, el CD despliega solo al servidor de pruebas (ver `ops/README.md`). El despliegue falla si Prisma tiene migraciones pendientes.
- **Migraciones destructivas en dos pasos (expandir/contraer):** no elimines en la misma migración tablas o columnas que la versión desplegada todavía consulta. Primero publica el código sin usarlas, y en un PR posterior elimina la tabla. Así lo hicieron `PermisosAdmin`/`UsuarioPermiso` y `ProblemaActivo`. Si la tabla puede tener datos, la migración debe fallar con una guarda `RAISE EXCEPTION`.
- Antes de aplicar una migración en el servidor: respaldo con `pg_dump --format=custom`, verificado con `pg_restore --list`, y solo entonces `prisma migrate deploy`. Prueba la migración antes en una base desechable, desde cero y con datos de ejemplo.
- Las pruebas E2E y de integración usan cuentas y datos ficticios; nunca apuntes `TEST_DATABASE_URL` a una base real.

## Architecture

```
backend/src/
  common/          # Guards, decorators, PrismaService, logger Winston, validadores, errores-prisma
  modules/
    auth/          # Login, JWT, refresh rotativo con detección de reuso por familia, sesiones, revocación de cuentas
    usuarios/      # Activar/desactivar cuentas y restablecer contraseña
    admins/        # Administradores y personal de admisión
    permisos/      # Permisos por rol (catálogo, roles, permisos efectivos)
    citas/         # Agendamiento, reagendamiento, wizard protocolo→especialidad→especialista→fechas, inasistencias
    pasantes/      # Pasantes por especialista (se eligen al agendar con atendidaPorId)
    calendario/    # Vista semanal, reagendar masivo/automático, cancelar día
    horarios/      # Horarios y bloqueos de especialistas
    pacientes/     # CRUD pacientes, inasistencias, bloqueo
    especialistas/ # CRUD especialistas, validación de cédula, color y código de calendario
    hce/           # Historia clínica electrónica: consultas, firma, PDF, recetas, certificados, exámenes, derivaciones
    enfermero/     # Triaje: signos vitales, alergias, antecedentes
    auditor/       # Revisión de HC
    auditoria/     # Pista de auditoría (módulo @Global)
    notificaciones/ # WhatsApp Cloud API, SMTP, Socket.IO, confirmaciones de cita
    reportes/      # Dashboard, analítica de diagnósticos, exportación
    especialidades/ feriados/ sedes/ consultorios/ seguros/ ubicacion/ health/

frontend/src/
  app/             # Páginas por rol: admin/, especialista/, enfermero/, auditor/, portero/, login/
  components/      # Componentes reutilizables
  hooks/           # useCarga (cargas con estado), useEspecialistaDashboard, use-countdown
  lib/
    api/           # Clientes de API por dominio; client.ts es el wrapper base (refresh de vuelo único, backoff)
    auth.ts        # Login/logout/restauración de sesión y hasPermission
    auth-context.tsx # AuthProvider y useAuth
    session.ts     # Sesión en memoria (accessToken + usuario)
    acceso-rutas.ts # Qué rutas ve cada rol
    routes.ts      # Constantes de rutas (ROUTES.admin.*, ROUTES.especialista.*, etc.)
  proxy.ts         # Convención de Next 16 (antes middleware): valida Origin/Referer en métodos no seguros
  types/           # Interfaces TypeScript por dominio
```

## Working conventions

- **Frontend imports**: alias `@/` apunta a `src/` (tsconfig paths).
- **Backend imports**: relativos. `PrismaService` se inyecta desde `src/common/prisma.service.ts`.
- **Módulos NestJS**: un directorio por dominio en `modules/<nombre>/`, con subcarpeta `dto/`.
- **API base URL**: `NEXT_PUBLIC_API_URL || 'http://localhost:3000/api/v1'`.
- **Tailwind 4**: usa los tokens de color primarios (`primary-500`, `primary-600`, etc.), nunca hex crudo. El tema está en `frontend/src/app/tema.css` (no hay `tailwind.config.ts`). En `space-y-*` el margen propio de un hijo gana o se suma, y los elementos en línea (`label`, `span`) lo ignoran: usa `block` o `flex flex-col gap-*`.
- **Texto clínico**: se guarda intacto, sin sanitizar en el backend. React escapa el texto y ESLint prohíbe `dangerouslySetInnerHTML`; los correos escapan lo que insertan.
- **Cargas en el frontend**: usa `useCarga` (no hay `useApi`); evita `useEffect` solo para pedir datos.

## Autenticación y permisos

- **Sesión**: JWT de acceso (15 min) en memoria del navegador, nunca en `localStorage` (`session.ts` borra restos antiguos), y refresh token opaco (7 días) en cookie httpOnly. El refresh del frontend es de vuelo único y entre pestañas usa `navigator.locks`.
- **Refresh en el backend**: lookup indexado por `Sesion.refreshHash` (HMAC) y rotación por familia; reusar un token revocado revoca la familia.
- **Revocación**: `Usuario.versionSesion`. Desactivar una cuenta o cambiar su contraseña la incrementa, revoca `Sesion`/`RefreshToken` y cierra sus sockets. Los JWT sin versión equivalen a versión 0.
- **Permisos por rol**: los menús y el backend usan las mismas claves `snake_case` del catálogo (`Permiso`). `PermisosService.efectivos` calcula roles y permisos de cada cuenta. `ADMIN` y `ADMISION_PRINCIPAL` tienen acceso total y su rol no se edita. Un rol con `sustituyePermisos` (p. ej. `MIGRADO_*`, creado para cuentas con excepciones) reemplaza a los roles funcionales mientras esté activo. El editor es `/admin/permisos` y exige `gestionar_permisos`. Usa `@RequirePermiso('clave')` en endpoints y `hasPermission('clave')` en el frontend; no compares roles a mano para permisos.
- **proxy.ts** no valida la sesión: solo Origin/Referer en métodos no seguros. El control de acceso por página lo hace el cliente con `AuthProvider` y `acceso-rutas.ts`; el backend siempre autoriza cada petición.

## Known issues / gotchas

1. **Cobertura aún baja en el frontend**: hay 32 suites / 184 pruebas de frontend, 46 suites / 242 unitarias y 9 de integración (51 pruebas) en el backend, más 2 E2E. Muchos módulos del frontend siguen sin pruebas.
2. **Sin formateador ni ESLint en el backend**: no hay `.prettierrc` y el backend solo se valida con `typecheck`.
3. **Certificados de asistencia antiguos**: `POST/GET consulta/:id/certificado-asistencia` y la bandera `compatibilidad` de `HceCertificadosService.emitir` no tienen llamadores; `descargarAsistencia` recupera PDFs firmados con el flujo antiguo. No los elimines sin decidir qué pasa con esos PDFs.
4. **Servidor de pruebas, no producción**: URL pública por túnel cloudflared (cambia al reiniciar). Para producción faltan dominio fijo, SMTP/WhatsApp, copia cifrada externa que incluya `shared/uploads` y exámenes, y SSH solo con claves (`ops/README.md`).

## opencode.md

`opencode.md` es un **documento de requisitos del producto** en prosa, no guías para desarrolladores. Enumera roles, flujos, estados y colores. NO lo trates como AGENTS.md ni como convenciones de código. Ante la duda sobre una funcionalidad, léelo solo para la intención funcional.

## Decision record

| # | Decisión | Estado |
|---|----------|--------|
| D1 | PostgreSQL en dev y prod; SQLite no es soportado | Vigente |
| D2 | Refactor, no reconstruir | Vigente |
| D3 | Eliminar `historia-clinica-legacy/` | Hecho |
| D4 | Eliminar `users/`, consolidar en `usuarios/` | Hecho |
| D5 | Implementar o eliminar `catalogos/` | Hecho (eliminado) |
| D6 | Refresh de vuelo único + AuthProvider | Hecho |
| D7 | Redirección SSR por página con middleware | Pendiente; hoy `proxy.ts` solo valida Origin/Referer |
| D8 | Firma digital de HC: modal + verificación de contraseña | Hecho |
| D9 | PDF de HC con pdfkit en el backend | Hecho |
| D10 | Cancelar protocolo a las 3 inasistencias | Hecho |
| D11 | Pruebas ≥40 % en hooks/servicios críticos | En curso |
| D12 | Consolidar semillas en un solo `prisma:seed` | Hecho |
| D13 | No regenerar la UI existente | Vigente |
| D15 | Sin microservicios ni bus de eventos | Vigente |

<!-- CODEGRAPH_START -->
## CodeGraph

In repositories indexed by CodeGraph (a `.codegraph/` directory exists at the repo root), reach for it BEFORE grep/find or reading files when you need to understand or locate code:

- **MCP tool** (when available): `codegraph_codegraph_explore` answers most code questions in one call — the relevant symbols' verbatim source plus the call paths between them, including dynamic-dispatch hops grep can't follow. Name a file or symbol in the query to read its current line-numbered source. If it's listed but deferred, load it by name via tool search.
- **Shell** (always works): `codegraph explore "<symbol names or question>"` prints the same output.

If there is no `.codegraph/` directory, skip CodeGraph entirely — indexing is the user's decision.

OpenCode puts the MCP server's key in front of each tool's name, so it lists this tool as `codegraph_codegraph_explore` where other agents list `codegraph_explore`; if the server is registered under another key, that key replaces the first `codegraph_`.
<!-- CODEGRAPH_END -->
