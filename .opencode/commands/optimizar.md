---
description: Mide y optimiza un flujo de NeuroAgenda; por defecto, el calendario semanal.
---

Optimiza este objetivo de NeuroAgenda: $ARGUMENTS

Si no hay objetivo, usa la carga del calendario semanal. Lee `AGENTS.md` y revisa los cambios existentes antes de tocar código. Para frontend, carga `vercel-react-best-practices` y confirma que las recomendaciones apliquen a Next.js 14. Para backend, carga `neuroagenda-backend-performance`. Si el flujo cruza ambas capas, usa las dos.

1. **Mide antes.** Usa solo desarrollo y datos ficticios. Fija el escenario, el rango de fechas, el volumen de datos y las condiciones de caché. Para el calendario, usa Chrome DevTools para medir el tiempo hasta que las citas sean visibles y contar peticiones del flujo. Si la espera principal está en el backend, mide también el endpoint o las consultas. Haz varias repeticiones comparables y registra la mediana. Si no puedes obtener una línea base, reporta el bloqueo y no hagas cambios de rendimiento especulativos.
2. **Aísla el cuello de botella.** Contrasta la medición con el código. Si el repositorio está indexado, usa CodeGraph para rastrear la ruta desde la pantalla hasta el servicio y revisar qué más usa el código afectado. Elige el cambio más pequeño que ataque la causa y mantén los contratos, permisos y reglas de agendamiento.
3. **Aplica y verifica.** Ejecuta las pruebas relevantes para el cambio. Si toca el flujo de citas, verifica que agendar y reagendar sigan funcionando con datos ficticios. Repite la medición con las mismas condiciones y explica cualquier regresión o resultado inconcluso. No toques producción ni uses datos reales de pacientes.
4. **Reporta.** Muestra el cuello de botella, los archivos cambiados, una tabla con las métricas antes y después y las pruebas ejecutadas. Distingue mejoras medidas de hipótesis que queden pendientes.
