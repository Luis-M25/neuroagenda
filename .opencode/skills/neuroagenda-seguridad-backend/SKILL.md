---
name: neuroagenda-seguridad-backend
description: Usa esta skill para revisión defensiva y endurecimiento de APIs NestJS, autenticación JWT, permisos por recurso, sesiones, auditoría y secretos de NeuroAgenda.
---

# Seguridad defensiva del backend

- Revisa guardas y permisos en rutas y servicios. Valida autorización de cada acción y de cada recurso, incluyendo listados, exportaciones, HCE, descargas y Socket.IO. Separa el rol de la relación con el recurso; deniega por defecto cuando no exista permiso explícito.
- Revisa expiración, revocación, rotación y concurrencia de sesiones con cambios compatibles con el flujo existente. Limita intentos y volumen donde corresponda. Restringe CORS a orígenes previstos y comprueba protección CSRF en operaciones que autentican por cookie; CORS no sustituye autorización.
- Valida los DTO en runtime, asigna campos de escritura explícitamente y usa consultas parametrizadas. No registres tokens, credenciales o contenido clínico. Distingue auditoría de acciones críticas de logs técnicos y usa identificadores de correlación sin datos de salud.
- Escribe pruebas de regresión defensivas con cuentas ficticias: 401 sin sesión, rechazo o no exposición para un rol o recurso no autorizado y éxito para el rol correcto; verifica que una solicitud denegada no cambie datos. Describe qué quedó verificado. Referencias: [OWASP ASVS](https://owasp.org/www-project-application-security-verification-standard/) y [OWASP API Security](https://owasp.org/www-project-api-security/).
