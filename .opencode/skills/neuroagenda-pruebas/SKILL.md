---
name: neuroagenda-pruebas
description: Usa esta skill para escribir y verificar pruebas Jest unitarias, de integración y de flujo, regresiones y casos críticos de NeuroAgenda.
---

# Pruebas enfocadas en riesgo

- Empieza por el contrato observable y añade una regresión cuando corrijas un error. Reutiliza los fixtures y patrones del repositorio. Usa datos sintéticos, un reloj controlado y una base aislada; no sobrescribas la base de desarrollo del usuario.
- Prioriza agendar, reagendar y cancelar; permisos por rol y recurso; transiciones de HCE; fallos de notificación; y límites de fechas y feriados. Evita mocks que oculten las garantías que necesitas verificar. Usa integración para persistencia, restricciones y transacciones.
- Ejecuta `npm test` en `frontend` o `backend` según corresponda; acota primero a los casos afectados. Para casos de navegador, usa Chrome DevTools en local si está disponible. Al informar, separa lo ejecutado, los resultados y lo que aún requiere otro entorno.
