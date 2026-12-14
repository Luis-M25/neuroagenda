import { ForbiddenException } from '@nestjs/common';
import { createHmac } from 'crypto';
import type { Request } from 'express';
import { WhatsappController } from './whatsapp.controller';
import type { WhatsappService } from './whatsapp.service';
import type { WhatsappEstadosService } from './whatsapp-estados.service';

describe('firma del webhook de WhatsApp', () => {
  const originalEnv = process.env;
  const secret = 'secreto-de-prueba';
  const body = Buffer.from('{\n  "object": "whatsapp_business_account"\n}');
  const signature = `sha256=${createHmac('sha256', secret).update(body).digest('hex')}`;
  const registrar = jest.fn();
  const controller = new WhatsappController({} as WhatsappService, { registrar } as unknown as WhatsappEstadosService);
  const request = (header: string | string[] | undefined, payload: unknown = body) => ({
    body: payload,
    headers: { 'x-hub-signature-256': header },
  } as unknown as Request);

  beforeEach(() => {
    registrar.mockClear();
    process.env = { ...originalEnv, NODE_ENV: 'production', WHATSAPP_APP_SECRET: secret };
  });

  afterEach(() => { process.env = originalEnv; });

  it('valida la firma antes de procesar el cuerpo', async () => {
    await expect(controller.receiveMessage(request(signature))).resolves.toEqual({ status: 'ok' });
    expect(registrar).toHaveBeenCalledWith({ object: 'whatsapp_business_account' });
  });

  it.each([[undefined], ['sha256=00'], [`${signature}\n`], [[signature, signature]]])(
    'rechaza firma ausente, malformada o duplicada (%p)',
    async (header) => {
      await expect(controller.receiveMessage(request(header))).rejects.toBeInstanceOf(ForbiddenException);
      expect(registrar).not.toHaveBeenCalled();
    },
  );

  it('rechaza el cuerpo modificado y el procesado sin los bytes originales', async () => {
    await expect(controller.receiveMessage(request(signature, Buffer.from('{}')))).rejects.toBeInstanceOf(ForbiddenException);
    await expect(controller.receiveMessage(request(signature, JSON.parse(body.toString())))).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rechaza una firma aunque tenga el formato esperado si falta el secreto en producción', async () => {
    delete process.env.WHATSAPP_APP_SECRET;
    await expect(controller.receiveMessage(request(signature))).rejects.toBeInstanceOf(ForbiddenException);
  });
});
