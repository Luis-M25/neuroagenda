---
name: neuroagenda-depuracion
description: Usa esta skill cuando falle un build, prueba, petición o comportamiento para diagnosticar la causa raíz sin bucles de prueba y error.
---

# Depuración reproducible

- Registra el resultado esperado, el observado y el escenario mínimo de desarrollo. Conserva el primer error útil, su origen y las condiciones del fallo. Usa datos ficticios.
- Escoge una hipótesis y una prueba que la confirme o descarte. Revisa primero red, consola, logs o la prueba acotada que corresponda. No repitas un comando sin cambiar la hipótesis, la entrada o la observación.
- Corrige la causa con un cambio pequeño, agrega una regresión cuando proceda y vuelve a ejecutar el escenario mínimo. Si faltan evidencias, informa el bloqueo y el próximo diagnóstico concreto.
