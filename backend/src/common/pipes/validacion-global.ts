import { BadRequestException, ValidationPipe } from '@nestjs/common';

/**
 * Validación de todas las solicitudes; main.ts y las pruebas usan la misma.
 *
 * El texto se guarda tal como llega. Antes se le quitaba el HTML a la entrada y eso alteraba datos clínicos:
 * «FC < 100» quedaba como «FC &lt; 100» y «<episodio…>» desaparecía. Ahora se escapa al mostrar: React lo
 * hace solo, los PDF imprimen el texto literal y los correos usan la plantilla `html` (common/utils/html.ts).
 */
export function crearValidacionGlobal(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    // Mensajes legibles y estructurados por campo. El frontend usa `errors`
    // para pintar el error debajo del input correspondiente.
    exceptionFactory: (errors) => {
      const fieldErrors = errors.map((e) => ({
        field: e.property,
        messages: e.constraints ? Object.values(e.constraints) : [`${e.property} inválido`],
      }));
      const messages = fieldErrors.flatMap((e) => e.messages);
      return new BadRequestException({
        message: messages.join('; ') || 'Datos inválidos',
        errors: fieldErrors,
      });
    },
  });
}
