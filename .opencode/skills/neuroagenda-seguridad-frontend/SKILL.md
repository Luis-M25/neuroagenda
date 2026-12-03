---
name: neuroagenda-seguridad-frontend
description: Usa esta skill para endurecer y revisar defensivamente sesiones, almacenamiento del navegador, XSS, CSP, caché, rutas y exposición de datos del frontend de NeuroAgenda.
---

# Seguridad defensiva del frontend

- Traza autenticación desde el cliente API hasta el servidor. No trates el middleware, las redirecciones, los botones ocultos o `localStorage` como controles de autorización. Evalúa exposición de tokens accesibles por JavaScript y coordina con el backend cualquier cambio de almacenamiento, cookies, CSRF o renovación de sesión.
- Usa el escape normal de React. Evita HTML crudo; cuando haya una necesidad validada, sanitiza y limita etiquetas y atributos. Valida esquemas y destinos de enlaces y redirecciones. Revisa CSP, dependencias de terceros y embebido según las necesidades de la app.
- No publiques secretos en `NEXT_PUBLIC_*`, bundles o mapas de fuente; no envíes datos de HCE en URLs, telemetría o logs del navegador. Revisa caché, precarga y estado persistente para que no retengan información tras cerrar sesión o cambiar de usuario.
- Comprueba los controles con cuentas ficticias y pruebas de regresión defensivas. Registra hallazgo, ubicación, riesgo, corrección y evidencia sin copiar credenciales. Referencias: [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) y [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/).
