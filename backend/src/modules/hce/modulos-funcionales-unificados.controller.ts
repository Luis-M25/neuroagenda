import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { GuardarActividadUnificadaDto, GuardarHistorialOcupacionalDto } from './dto/modulos-funcionales-unificados.dto';
import { HcePatientGuard } from './hce-patient.guard';
import { ModulosFuncionalesUnificadosService } from './modulos-funcionales-unificados.service';

type Actor = { sub: string; rol: string };

@Controller('hce')
@UseGuards(JwtAuthGuard, RolesGuard, HcePatientGuard)
@Roles('ESPECIALISTA', 'ADMISION_PRINCIPAL', 'AUDITOR')
export class ModulosFuncionalesUnificadosController {
  constructor(private readonly modulos: ModulosFuncionalesUnificadosService) {}

  @Get('paciente/:id/historial-ocupacional')
  ocupacion(@Param('id') pacienteId: string, @CurrentUser() actor: Actor) {
    return this.modulos.consultar(pacienteId, 'ocupacion_escolaridad', actor);
  }

  @Put('paciente/:id/historial-ocupacional')
  @Roles('ESPECIALISTA', 'ADMISION_PRINCIPAL')
  guardarOcupacion(@Param('id') pacienteId: string, @Body() dto: GuardarHistorialOcupacionalDto, @CurrentUser() actor: Actor) {
    return this.modulos.guardarOcupacion(pacienteId, dto, actor);
  }

  @Get('paciente/:id/actividad-funcional-unificada')
  actividad(@Param('id') pacienteId: string, @CurrentUser() actor: Actor) {
    return this.modulos.consultar(pacienteId, 'actividad_funcional', actor);
  }

  @Put('paciente/:id/actividad-funcional-unificada')
  @Roles('ESPECIALISTA', 'ADMISION_PRINCIPAL')
  guardarActividad(@Param('id') pacienteId: string, @Body() dto: GuardarActividadUnificadaDto, @CurrentUser() actor: Actor) {
    return this.modulos.guardar(pacienteId, 'actividad_funcional', dto.version, { texto: dto.texto }, actor);
  }
}
