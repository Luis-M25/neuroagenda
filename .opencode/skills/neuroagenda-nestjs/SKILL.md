---
name: neuroagenda-nestjs
description: Usa esta skill para implementar módulos, controladores, DTO, servicios, endpoints y cambios de persistencia con NestJS 11 y Prisma 5 en NeuroAgenda.
---

# NestJS en NeuroAgenda

- Verifica el módulo realmente registrado y el contrato existente bajo `/api/v1`. Usa controladores para HTTP, DTO para validación en tiempo de ejecución y servicios para reglas de negocio. Reutiliza `PrismaService` mediante inyección.
- Valida parámetros, cuerpo y filtros en el límite. Especifica campos permitidos en escrituras y construye respuestas explícitas; no expongas objetos Prisma completos cuando incluyan datos internos. Mantén el contrato de estados y errores.
- Protege invariantes de citas e historia clínica en el servicio y base de datos cuando corresponda. Para operaciones concurrentes, verifica qué garantías ofrece el proveedor; no asumas que comprobar disponibilidad antes de escribir basta. Define efectos posteriores a la confirmación de la transacción.
- Revisa zona horaria, feriados y límites de fecha según las reglas existentes. Distingue SQLite local de PostgreSQL al diseñar consultas y migraciones. Conserva permisos y auditoría.
- Ejecuta pruebas relevantes y `npm run typecheck` en `backend`. Para autorización usa `neuroagenda-seguridad-backend`; para tiempos y consultas, `neuroagenda-backend-performance`. Referencia: [NestJS](https://docs.nestjs.com/).
