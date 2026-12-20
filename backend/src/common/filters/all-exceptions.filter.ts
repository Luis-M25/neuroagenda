import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

const CAMPOS_LOGIN = ['intentosRestantes', 'retryAfterSegundos', 'bloqueadoHasta', 'motivo'] as const;

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'Error interno del servidor';
    const details: Record<string, unknown> = {};

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (typeof exceptionResponse === 'object' && exceptionResponse !== null) {
        const resp = exceptionResponse as Record<string, unknown>;
        message = typeof resp.message === 'string' ? resp.message : exception.message;
        if (Array.isArray(resp.errors)) details.errors = resp.errors;
        if (typeof resp.field === 'string') details.field = resp.field;
        // Bloqueo de especialistas con citas pendientes: el cliente muestra la lista para confirmar su cancelación.
        if (resp.codigo === 'CITAS_PENDIENTES' && Array.isArray(resp.citas)) {
          details.codigo = resp.codigo;
          details.citas = resp.citas;
        }
        for (const campo of CAMPOS_LOGIN) {
          if (resp[campo] !== undefined) details[campo] = resp[campo];
        }
      }
    }

    const isProduction = process.env.NODE_ENV === 'production';
    if (status >= 500 && isProduction) {
      message = 'Error interno del servidor';
    }

    this.logger.error(`${request.method} ${request.route?.path ?? '<sin ruta>'} -> ${status}`);

    if (status === HttpStatus.TOO_MANY_REQUESTS && typeof details.retryAfterSegundos === 'number') {
      response.setHeader('Retry-After', String(Math.max(1, Math.ceil(details.retryAfterSegundos))));
    }

    response.status(status).json({
      statusCode: status,
      message,
      ...details,
      timestamp: new Date().toISOString(),
      path: request.path,
    });
  }
}
