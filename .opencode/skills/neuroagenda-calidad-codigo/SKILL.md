---
name: neuroagenda-calidad-codigo
description: Usa esta skill para aplicar SOLID, POO y composición, mantener archivos JS/TS cortos y refactorizar código React, NestJS y Prisma sin sobreingeniería.
---

# Tamaño y arquitectura del código

- Mantén hasta 350 líneas físicas por archivo JS/TS nuevo y no hagas crecer archivos existentes por encima del límite. Cuenta comentarios y líneas en blanco. Divide por responsabilidad (componente, hook, DTO, caso de uso, adaptador o prueba), no por número arbitrario ni eliminando documentación útil. Ejecuta `npm run check:file-lines` desde la raíz.
- Aplica SOLID donde ayude: una razón de cambio por módulo; una extensión no debería exigir dispersar cambios; las implementaciones deben respetar sus contratos; usa interfaces enfocadas e inyecta dependencias variables en límites reales. Usa POO e inyección de dependencias donde NestJS las aproveche; en React prefiere componentes funcionales y composición. Para transformaciones, prefiere funciones puras.
- Favorece cohesión, tipos explícitos en contratos y efectos visibles en los límites. Evita clases, patrones, interfaces o archivos sin una responsabilidad útil. No generalices dos casos que pueden evolucionar por separado.
- Durante un refactor, conserva API pública, permisos y reglas de negocio; valida con las pruebas afectadas. Si el límite exige una división grande, aísla primero la responsabilidad que vas a cambiar.
