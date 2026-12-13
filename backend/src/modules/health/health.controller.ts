import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { constants } from 'node:fs';
import { access, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { PrismaService } from '../../common/prisma.service';
import { depositoExamenesHce } from '../../common/utils/deposito-hce';

async function directorioDisponible(ruta: string) {
  try {
    if (!(await stat(ruta)).isDirectory()) return false;
    await access(ruta, constants.R_OK | constants.W_OK | constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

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
    const [database, uploads, examenes] = await Promise.all([
      this.prisma.$queryRaw`SELECT 1`.then(() => true, () => false),
      directorioDisponible(join(process.cwd(), 'uploads')),
      directorioDisponible(depositoExamenesHce()),
    ]);
    const checks = { database, uploads, examenes };
    if (!database || !uploads || !examenes) {
      throw new ServiceUnavailableException({
        status: 'error',
        checks,
        timestamp: new Date().toISOString(),
      });
    }

    return { status: 'ok', checks, timestamp: new Date().toISOString(), uptime: process.uptime() };
  }
}
