import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { accessSync, constants } from 'node:fs';
import { join } from 'node:path';
import { PrismaService } from '../../common/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private prisma: PrismaService) {}

  @Get()
  check() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    };
  }

  /**
   * Readiness: comprueba que la base de datos responda y que el depósito de
   * archivos clínicos (PDF, exámenes) sea escribible. El despliegue solo debe
   * activar una versión si ambas dependencias están disponibles.
   */
  @Get('ready')
  async ready() {
    const checks = { database: false, uploads: false };

    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.database = true;
    } catch {
      checks.database = false;
    }

    try {
      accessSync(join(process.cwd(), 'uploads'), constants.W_OK);
      checks.uploads = true;
    } catch {
      checks.uploads = false;
    }

    if (!checks.database || !checks.uploads) {
      throw new ServiceUnavailableException({
        status: 'error',
        checks,
        timestamp: new Date().toISOString(),
      });
    }

    return { status: 'ok', checks, timestamp: new Date().toISOString(), uptime: process.uptime() };
  }
}
