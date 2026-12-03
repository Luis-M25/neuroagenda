---
name: neuroagenda-continuidad
description: Usa esta skill para continuidad operativa, despliegues, migraciones, respaldos, restauración, monitoreo y respuesta a fallas de NeuroAgenda.
---

# Continuidad operativa

- Identifica las funciones críticas, dependencias y responsables. Define con el equipo pérdida de datos y tiempo de recuperación tolerables (RPO/RTO). Prioriza agenda, acceso a HCE y restauración verificable antes de optimizar objetivos de disponibilidad.
- Prepara cambios de esquema y despliegues con prueba previa, compatibilidad durante la transición y estrategia de reversión o recuperación. SQLite de desarrollo no sustituye la validación de migraciones en PostgreSQL de pruebas. No asumas que revertir un binario revierte sus datos.
- Prueba respaldos mediante restauración en entorno aislado usando datos sintéticos. Protege copias, limita acceso y verifica integridad, tiempos y política de retención autorizada. Clasifica alertas y registra tiempos, impacto, recuperación y acciones de seguimiento.
- Separa disponibilidad de diagnóstico: usa métricas de errores y latencia, comprobaciones de salud y correlación de eventos sin exponer contenido de HCE. Mantén instrucciones operativas reproducibles por otro integrante del equipo.
