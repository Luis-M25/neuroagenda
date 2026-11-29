import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { HceController } from './hce.controller';
import { HcePdfRetryController } from './hce-pdf-retry.controller';
import { HcePatientGuard } from './hce-patient.guard';
import { HceService } from './hce.service';
import { HceConfigService } from './hce-config.service';
import { HceTemplatesService } from './hce-templates.service';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';

@Module({
  imports: [MulterModule.register({}), NotificacionesModule],
  controllers: [HceController, HcePdfRetryController],
  providers: [HceService, HceConfigService, HceTemplatesService, HcePatientGuard],
  exports: [HceService, HceConfigService],
})
export class HceModule {}
