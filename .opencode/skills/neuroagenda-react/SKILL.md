---
name: neuroagenda-react
description: Usa esta skill para desarrollar o refactorizar componentes React, páginas Next.js 14 App Router, formularios, hooks y estados de interfaz de NeuroAgenda.
---

# React en NeuroAgenda

- Lee `AGENTS.md` y revisa el componente, su consumidor y el cliente API antes de editar. Reutiliza componentes y tokens Tailwind; no reemplaces una pantalla entera para corregir un estado.
- Mantén la frontera servidor/cliente: usa `'use client'` donde haya eventos, hooks o APIs del navegador. No leas `localStorage` durante el render del servidor. Evita serializar datos clínicos o privados que la pantalla no necesita.
- Deriva valores de props y estado durante el render; usa efectos para sincronizar sistemas externos, con limpieza y dependencias explícitas. Evita duplicar estado, usar índices como claves en listas reordenables o memoizar sin evidencia.
- Usa los clientes API y tipos de dominio existentes. Verifica estados de carga, vacío, error, éxito y reintento; evita envíos dobles y respuestas tardías que sobrescriban filtros nuevos. Conserva semántica y foco en formularios y modales.
- Ejecuta las pruebas relevantes y `npm run lint` desde `frontend`. Para cambios de rendimiento, complementa con `vercel-react-best-practices` y verifica compatibilidad con Next.js 14. Referencias: [React](https://react.dev/learn), [Next.js 14](https://nextjs.org/docs/14).
