import { ForbiddenException } from '@nestjs/common';
import { createHmac } from 'crypto';
import type { Request } from 'express';
import { WhatsappController } from './whatsapp.controller';
import type { WhatsappService } from './whatsapp.service';

describe('firma del webhook de WhatsApp', () => {
  const originalEnv = process.env;
  const secret = 'secreto-de-prueba';
  const body = Buffer.from('{\n  "object": "whatsapp_business_account"\n}');
  const signature = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
  const controller = new WhatsappController({} as WhatsappService);
  const request = (header: string | string[] | undefined, payload: unknown = body) => ({
    body: payload,
    headers: { 'x-hub-signature-256': header },
  } as unknown as Request);

  beforeEach(() => {
    process.env = { ...originalEnv, NODE_ENV: 'production', WHATSAPP_APP_SECRET: secret };
  });

  afterEach(() => { process.env = originalEnv; });

  it('acepta la firma sobre los bytes recibidos', () => {
    expect(controller.receiveMessage(request(signature))).toEqual({ status: 'ok' });
  });

  it.each([[undefined], ['sha256=00'], [`${signature}\n`], [[signature, signature]]])(
    'rechaza firma ausente, malformada o duplicada (%p)',
    (header) => {
      expect(() => controller.receiveMessage(request(header))).toThrow(ForbiddenException);
    },
  );

  it('rechaza el cuerpo modificado y el procesado sin los bytes originales', () => {
    expect(() => controller.receiveMessage(request(signature, Buffer.from('{}')))).toThrow(ForbiddenException);
    expect(() => controller.receiveMessage(request(signature, JSON.parse(body.toString())))).toThrow(ForbiddenException);
  });

  it('rechaza una firma aunque tenga el formato esperado si falta el secreto en producción', () => {
    delete process.env.WHATSAPP_APP_SECRET;
    expect(() => controller.receiveMessage(request(signature))).toThrow(ForbiddenException);
  });
});
