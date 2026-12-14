# NeuroAgenda — seguimiento de correcciones

- [x] **1. Portería:** limitar los datos del paciente y el calendario al alcance operativo; conservar búsqueda y recepción. Pasaron las pruebas de pacientes y calendario.
- [x] **2. HCE:** comprobar el vínculo y los permisos por consulta y documento; impedir la escritura de antecedentes históricos. Verificado por HTTP y PostgreSQL.
- [x] **3. Agenda:** validar el horario al mover citas, habilitar el lote, mostrar el resultado real y corregir la fecha de Portería. Pasaron las regresiones de validación, PostgreSQL y frontend.
- [x] **4. Inasistencias:** impedir faltas anticipadas y mostrar la decisión de cancelación solo cuando corresponda. Verificado el límite horario de Ecuador y las tres faltas con aviso persistido.
- [x] **5. Documentos:** preservar originales, recuperar certificados desde datos firmados y verificar los archivos de exámenes. PostgreSQL confirmó la recuperación del certificado y la preservación del original; la prueba de exámenes detectó alteraciones del archivo.
- [x] **6. Confirmaciones:** guardar los envíos pendientes, gestionar reintentos y registrar la entrega de WhatsApp. Verificados en PostgreSQL el guardado atómico, los reintentos, la concurrencia entre procesos y el aviso de entrega simulado.

## Verificación local

Pasaron 197 pruebas de backend, 133 de frontend, 43 de integración en PostgreSQL y 4 de navegador. Compilaron ambos proyectos. La restauración aislada conservó los SHA-256 del PDF original y del examen privado. SMTP aceptó el mensaje en un servidor local, y la carga de WhatsApp se verificó con un adaptador de prueba.

## Verificación en producción

- [ ] Verificar CI y publicar el SHA aprobado.
- [x] Restaurar el respaldo de producción en un entorno aislado antes de aplicar la migración. Se restauraron PostgreSQL y ambos depósitos, se comprobaron los SHA-256 de los PDF y se ensayó la migración. El depósito de exámenes estaba vacío.
- [ ] Aplicar la migración de confirmaciones y validar `/api/v1/health/ready` con la versión publicada. El script instalado ya usa esa sonda.
- [ ] Restablecer el entorno de la presentación tras confirmar el destino y la cuenta principal que se conservará.
- [ ] Comprobar la recepción de WhatsApp y correo con destinatarios autorizados. Aplazado hasta contar con las claves de los proveedores.
