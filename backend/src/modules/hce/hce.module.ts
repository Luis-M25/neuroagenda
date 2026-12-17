import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { HceController } from './hce.controller';
import { HceExamenesController } from './hce-examenes.controller';
import { HcePdfRetryController } from './hce-pdf-retry.controller';
import { HcePatientGuard } from './hce-patient.guard';
import { HceService } from './hce.service';
import { HceConfigService } from './hce-config.service';
import { HceTemplatesService } from './hce-templates.service';
import { MedicamentosCatalogoController } from './medicamentos-catalogo.controller';
import { MedicamentosCatalogoService } from './medicamentos-catalogo.service';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { PlantillaModulosHceController } from './plantilla-modulos-hce.controller';
import { PlantillaModulosHceService } from './plantilla-modulos-hce.service';
import { ModulosFuncionalesUnificadosController } from './modulos-funcionales-unificados.controller';
import { ModulosFuncionalesUnificadosService } from './modulos-funcionales-unificados.service';
import { PedidosOrdenesController } from './pedidos-ordenes.controller';
import { PedidosOrdenesService } from './pedidos-ordenes.service';
import { EvaluacionEspecializadaController } from './evaluacion-especializada.controller';
import { HistorialDiscusionController } from './historial-discusion.controller';
import { ExamenesResultadosService } from './examenes-resultados.service';
import { ConsentimientosArchivoService } from './consentimientos-archivo.service';
import { HceConsentimientosController } from './hce-consentimientos.controller';
import { HceTrazabilidadController } from './hce-trazabilidad.controller';

@Module({
  imports: [MulterModule.register({}), NotificacionesModule],
  controllers: [HceController, HceExamenesController, HcePdfRetryController, MedicamentosCatalogoController, PlantillaModulosHceController, ModulosFuncionalesUnificadosController, PedidosOrdenesController, EvaluacionEspecializadaController, HistorialDiscusionController, HceTrazabilidadController, HceConsentimientosController],
  providers: [HceService, HceConfigService, HceTemplatesService, HcePatientGuard, MedicamentosCatalogoService, PlantillaModulosHceService, ModulosFuncionalesUnificadosService, PedidosOrdenesService, ExamenesResultadosService, ConsentimientosArchivoService],
  exports: [HceService, HceConfigService, PlantillaModulosHceService],
})
export class HceModule {}
