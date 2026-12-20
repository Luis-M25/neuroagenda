---
name: neuroagenda-cambios-seguros
description: Usa esta skill para editar o refactorizar varios archivos, revisar diffs, preservar cambios locales y seleccionar las comprobaciones correctas antes de entregar.
---

# Cambios pequeños y verificables

- Revisa `git status --short` y el diff de los archivos afectados. Conserva cambios del usuario; no restaures ni reformatees partes no relacionadas. Busca cómo se hace un cambio similar antes de duplicar código o agregar dependencias.
- Mantén un cambio funcional por unidad revisable. Separa movimientos de código de cambios de comportamiento cuando facilite comprobar el resultado. Mantén contratos de API y esquema salvo que el objetivo sea modificarlos.
- Revisa el diff final. Ejecuta el control de longitud y las pruebas afectadas; el backend usa `npm run typecheck` y el frontend `npm run lint` cuando corresponda. Reporta qué pasó, qué falló y qué quedó sin comprobar. No hagas commit ni push a menos que te lo pidan.
