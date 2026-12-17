import { Module } from '@nestjs/common';
import { EspecialistasController } from './especialistas.controller';
import { EspecialistasService } from './especialistas.service';
import { BloqueosGrupalesService } from './bloqueos-grupales.service';
import { EstadoEspecialistaService } from './estado-especialista.service';

@Module({
  controllers: [EspecialistasController],
  providers: [EspecialistasService, BloqueosGrupalesService, EstadoEspecialistaService],
  exports: [EspecialistasService],
})
export class EspecialistasModule {}
