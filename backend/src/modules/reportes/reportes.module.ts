import { Module } from '@nestjs/common';
import { ReportesController } from './reportes.controller';
import { ReportesService } from './reportes.service';
import { DiagnosticosPacienteService } from './diagnosticos-paciente.service';
import { DiagnosticosAnaliticaService } from './diagnosticos-analitica.service';
import { HceModule } from '../hce/hce.module';

@Module({
  imports: [HceModule],
  controllers: [ReportesController],
  providers: [ReportesService, DiagnosticosPacienteService, DiagnosticosAnaliticaService],
})
export class ReportesModule {}
