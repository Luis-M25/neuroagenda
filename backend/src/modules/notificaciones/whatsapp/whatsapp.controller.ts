import { Controller, Get, Post, Body, Query, HttpCode, Logger, Req, ForbiddenException, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { createHmac, timingSafeEqual } from 'crypto';
import { WhatsappService } from './whatsapp.service';
import { JwtAuthGuard } from '../../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../../common/guards/roles.guard';
import { Roles } from '../../../common/decorators/roles.decorator';

function verifyMetaSignature(
  rawBody: Buffer,
  signatureHeader: string | string[] | undefined,
  appSecret: string,
): boolean {
  if (typeof signatureHeader !== 'string' || signatureHeader.length !== 71 ||
      !/^sha256=[a-f0-9]{64}$/.test(signatureHeader)) return false;
  const expected = createHmac('sha256', appSecret).update(rawBody).digest();
  return timingSafeEqual(expected, Buffer.from(signatureHeader.slice(7), 'hex'));
}

@Controller('whatsapp')
export class WhatsappController {
  private readonly logger = new Logger(WhatsappController.name);

  constructor(private whatsappService: WhatsappService) {}

  @Get('webhook')
  verifyWebhook(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') token: string,
    @Query('hub.challenge') challenge: string,
  ) {
    const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;
    if (mode === 'subscribe' && verifyToken && token === verifyToken) {
      return challenge;
    }
    return 'Verification failed';
  }

  @Post('webhook')
  @HttpCode(200)
  receiveMessage(@Req() req: Request) {
    const appSecret = process.env.WHATSAPP_APP_SECRET;
    if (appSecret || process.env.NODE_ENV === 'production') {
      // El parser raw de main.ts conserva los bytes firmados por Meta.
      if (!appSecret || !Buffer.isBuffer(req.body) ||
          !verifyMetaSignature(req.body, req.headers['x-hub-signature-256'], appSecret)) {
        throw new ForbiddenException('Firma invalida');
      }
    }

    this.logger.log('WhatsApp webhook recibido');
    return { status: 'ok' };
  }

  @Post('test')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMISION_PRINCIPAL')
  testWhatsApp(@Body() dto: { to: string; template: string; params: Record<string, string> }) {
    return this.whatsappService.sendTemplate(dto.to, dto.template, dto.params);
  }
}
