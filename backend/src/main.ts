import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger, BadRequestException } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { json, urlencoded, raw } from 'express';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { WinstonModule } from 'nest-winston';
import { AppModule } from './app.module';
import { validateRequiredEnv } from './common/env.validation';
import { SanitizePipe } from './common/pipes/sanitize.pipe';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { winstonLogger } from './common/winston.logger';

async function bootstrap() {
  validateRequiredEnv();

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bodyParser: false,
    logger: WinstonModule.createLogger({ instance: winstonLogger }),
  });

  const logger = new Logger('Bootstrap');

  app.use(compression());

  app.use(cookieParser());
  app.use(helmet());

  app.use('/api/v1/whatsapp/webhook', raw({ type: 'application/json' }));
  app.use(json({ limit: '10mb' }));
  app.use(urlencoded({ limit: '10mb', extended: true }));

  const trustProxy = process.env.TRUST_PROXY?.trim();
  if (trustProxy) {
    if (/^\d+$/.test(trustProxy)) app.set('trust proxy', Number(trustProxy));
    else if (trustProxy === 'true' || trustProxy === 'false') app.set('trust proxy', trustProxy === 'true');
    else app.set('trust proxy', trustProxy);
  } else if (process.env.NODE_ENV === 'production') {
    // Por defecto se asume un solo proxy (Nginx). Si hay otro salto delante
    // (p. ej. un túnel cloudflared), define TRUST_PROXY con el total de saltos.
    app.set('trust proxy', 1);
  }

  if (process.env.NODE_ENV === 'production') {
    app.use((_req: any, res: any, next: any) => {
      if (!_req.secure) {
        const host = _req.get('host') || 'localhost';
        return res.redirect(301, `https://${host}${_req.url}`);
      }
      next();
    });
  }

  app.useGlobalFilters(new AllExceptionsFilter());

  app.useGlobalPipes(
    new SanitizePipe(),
    new ValidationPipe({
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
    }),
  );

  app.setGlobalPrefix('api/v1');
  const frontendOrigin = process.env.FRONTEND_URL || '';
  const socketOrigin = process.env.SOCKET_CORS_ORIGIN || frontendOrigin;
  const origins = [frontendOrigin, socketOrigin].filter(Boolean);

  if (origins.length === 0) {
    logger.warn(
      'No se configuraron origenes CORS. ' +
      'Configura FRONTEND_URL o SOCKET_CORS_ORIGIN en las variables de entorno.',
    );
  }

  app.enableCors({
    origin: origins.length > 0 ? origins : false,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-request-id'],
    exposedHeaders: ['Retry-After'],
    credentials: true,
    maxAge: 86400,
  });

  if (process.env.NODE_ENV !== 'production' && process.env.SWAGGER_ENABLED === 'true') {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('Agendamiento Medico API')
      .setDescription('API del Sistema de Agendamiento de Citas Medicas - Instituto de Neurociencias')
      .setVersion('1.0')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document);
    logger.log('Swagger local disponible en /api/docs');
  }

  const port = process.env.PORT || 3000;
  const host = process.env.HOST;
  if (host) await app.listen(port, host);
  else await app.listen(port);
  logger.log(`Backend running on http://localhost:${port}`);
}
bootstrap();
