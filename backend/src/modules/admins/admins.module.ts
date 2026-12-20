import { Module } from '@nestjs/common';
import { AdminsController } from './admins.controller';
import { AdminsService } from './admins.service';
import { AccesoCuentaService } from './acceso-cuenta.service';
import { PermisosModule } from '../permisos/permisos.module';

@Module({
  imports: [PermisosModule],
  controllers: [AdminsController],
  providers: [AdminsService, AccesoCuentaService],
  exports: [AdminsService],
})
export class AdminsModule {}
