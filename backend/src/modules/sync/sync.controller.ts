import { Controller, Get, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { SyncService } from './sync.service';

// Estado interno de la sincronización: no se expone sin sesión de administrador.
@Controller('sync')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class SyncController {
  constructor(private syncService: SyncService) {}

  @Get('status')
  getStatus() {
    return this.syncService.getStatus();
  }
}
