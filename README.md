# Sistema de Agendamiento de Citas Médicas

Sistema de gestión de citas médicas con HCE, agendamiento, notificaciones y reportes.

## Stack

| Capa | Tecnología |
|------|-----------|
| Backend | NestJS 11 + Prisma 5 + TypeScript |
| Frontend | Next.js 14 (App Router) + React 18 + Tailwind CSS |
| Base de datos | SQLite (desarrollo) / PostgreSQL (producción) |
| Auth | JWT + refresh tokens rotativos (cookie httpOnly) |
| Notificaciones | WhatsApp Cloud API + SMTP + WebSocket |

## Requisitos

- Node.js 20+
- npm 10+
- (Opcional) Docker + Docker Compose

## Instalación

```bash
# 1. Clonar y entrar
git clone <repo>
cd agendamiento

# 2. PostgreSQL (el provider de Prisma es postgresql; no hay modo SQLite)
docker compose up -d postgres

# 3. Backend
cd backend
cp .env.example .env     # Editar secretos y DATABASE_URL
npm ci
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
npm run start:dev        # http://localhost:3000

# 4. Frontend
cd ../frontend
npm ci
npm run dev              # http://localhost:3001
```

## Variables de entorno

Ver `backend/.env.example` para la lista completa. Variables críticas:

| Variable | Descripción |
|----------|-------------|
| `JWT_SECRET` | Secreto JWT (generar con `openssl rand -hex 64`) |
| `JWT_REFRESH_SECRET` | Secreto refresh (generar con `openssl rand -hex 64`) |
| `FRONTEND_URL` | URL del frontend para CORS |
| `DATABASE_URL` | Cadena PostgreSQL (obligatoria; el schema no soporta SQLite) |
| `TEST_DATABASE_URL` | Base PostgreSQL desechable para tests de integración |
| `WHATSAPP_ACCESS_TOKEN` | Token de WhatsApp Business API |

## Comandos principales

```bash
# Backend
npm run build            # Compilar TypeScript
npm run start:dev        # Dev con hot-reload
npx prisma db push       # Sincronizar schema
npm run prisma:seed      # Seed datos demo + permisos
npm test                 # Tests (26 tests)

# Frontend
npm run dev              # Dev con hot-reload
npm run build            # Build producción
npm test                 # Tests (38 tests)

# Ambos
npx tsc --noEmit         # Type check sin emitir
```

## Pruebas

```bash
# Unitarias (no necesitan base de datos)
cd backend && npm test
cd frontend && npm test

# Integración (nunca usan la base de desarrollo)
docker compose --profile test up -d postgres-test
# TEST_DATABASE_URL debe apuntar a localhost:5433/agendamiento_test
cd backend
npm run prisma:migrate:test
npm run test:integration
```

`TEST_DATABASE_URL` es obligatoria: el setup de Jest falla si falta, si apunta a SQLite,
si iguala `DATABASE_URL` o si el nombre de la base no contiene `test`.

Para las pruebas de sesión en navegador, exporta la misma `TEST_DATABASE_URL` y ejecuta desde `frontend`:

```bash
npx playwright install chromium
npm run test:e2e
```

Playwright aplica las migraciones en la base de pruebas y levanta NestJS y Next.js
en los puertos locales 3300 y 3301. Usa `E2E_BROWSER_CHANNEL=chrome` si prefieres usar Google Chrome instalado.

## Estructura del proyecto

```
agendamiento/
├── backend/
│   ├── prisma/              # Schema + seeds
│   └── src/
│       ├── common/          # Guards, decorators, pipes, utils
│       └── modules/         # Módulos NestJS
│           ├── auth/        # Login, JWT, refresh tokens
│           ├── citas/       # Agendamiento, reagendamiento
│           ├── hce/         # Historia clínica electrónica
│           ├── pacientes/   # CRUD pacientes
│           ├── especialistas/ # CRUD especialistas
│           ├── reportes/    # Dashboard, export CSV
│           ├── notificaciones/ # WhatsApp, email, WebSocket
│           └── ...
├── frontend/
│   └── src/
│       ├── app/             # Páginas Next.js (App Router)
│       ├── components/      # UI components
│       ├── hooks/           # Custom hooks
│       ├── lib/             # API client, utils, auth
│       └── types/           # TypeScript interfaces
└── PLAN_PROYECTO.md         # Plan y progreso
```

## Rotación de secretos

```bash
# Generar nuevos secretos JWT
openssl rand -hex 64

# Actualizar en .env
JWT_SECRET=<nuevo-valor>
JWT_REFRESH_SECRET=<nuevo-valor>

# Revocar token de WhatsApp en: https://business.facebook.com/settings
```

## Perfiles de base de datos

- **PostgreSQL (dev y prod)**: `DATABASE_URL` con cadena de conexión Postgres; Prisma solo declara el provider `postgresql`.
- **PostgreSQL de pruebas**: perfil `test` (`postgres-test`, puerto 5433) + `TEST_DATABASE_URL`.

```bash
docker compose up -d                      # app + PostgreSQL
docker compose --profile test up -d postgres-test   # base desechable de tests
```

## Troubleshooting

### WhatsApp 401
- Verificar `WHATSAPP_ACCESS_TOKEN` en Meta Business
- El token expira cada 60 días, requiere regeneración

### Error de compilación
```bash
cd backend && npx prisma generate && npm run build
```

### Tests fallan por dependencias de NestJS
```bash
cd backend && npm run test
# Si falta NotificationDispatcher, agregar mock en el test spec
```

## Licencia

Uso interno — Instituto de Neurociencias
