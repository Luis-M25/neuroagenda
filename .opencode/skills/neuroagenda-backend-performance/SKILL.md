---
name: neuroagenda-backend-performance
description: Usa esta skill para medir, revisar y optimizar consultas Prisma 5, endpoints NestJS 11 y servicios de citas, calendario o reportes de NeuroAgenda.
---

# Rendimiento del backend de NeuroAgenda

1. Lee `AGENTS.md` y confirma las versiones y el proveedor de base de datos. El entorno local usa SQLite; producción usa PostgreSQL. No extrapoles tiempos o planes de SQLite a PostgreSQL.
2. Traza el flujo controlador → servicio → Prisma. Usa CodeGraph si está disponible y el proyecto está indexado; si no, navega el código directamente. Identifica la consulta, endpoint o trabajo repetido que domina el tiempo.
3. Mide una línea base en desarrollo con datos ficticios: fija el rango de fechas, tamaño de los datos y estado de caché; registra varias ejecuciones comparables y su mediana. Cuenta consultas o filas leídas cuando puedas hacerlo sin volcar valores sensibles. No uses datos clínicos ni conectes a producción.
4. Elige un cambio pequeño respaldado por la medición: elimina N+1 con lecturas por lote, selecciona los campos necesarios sin cambiar la respuesta pública, o revisa filtros, orden y paginación. Propón un índice solo si el patrón de consulta y el plan lo justifican; comprueba la compatibilidad con el proveedor y no apliques migraciones en producción.
5. Conserva permisos, auditoría, estados de cita, zona horaria y transacciones. Si cambias la lógica de disponibilidad o escritura, verifica que agendar y reagendar funcionen y que dos citas no puedan ocupar el mismo horario cuando la regla lo prohíba. En SQLite, valida el comportamiento local y deja explícita cualquier comprobación pendiente en PostgreSQL.
6. Ejecuta las pruebas afectadas y `npm run typecheck` desde `backend` cuando toques TypeScript. Repite la medición con las mismas condiciones. Reporta resultados, regresiones y limitaciones; si no pudiste medir, no afirmes una mejora.
