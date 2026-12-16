import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards, ForbiddenException } from '@nestjs/common';
import { CalendarioService } from './calendario.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RequirePermiso } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ActualizarBloqueoDiaDto, BloquearDiaDto } from './dto/bloqueo-dia.dto';
import type { ActorCitas } from '../citas/citas-acceso';

@Controller('calendario')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CalendarioController {
  constructor(private calendarioService: CalendarioService) {}

  @Get('eventos')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION', 'ESPECIALISTA', 'PORTERO')
  getEventos(
    @Query('fechaInicio') fechaInicio: string,
    @Query('fechaFin') fechaFin: string,
    @Query('especialistaId') especialistaId?: string,
    @CurrentUser() user?: any,
  ) {
    return this.calendarioService.getEventos(
      fechaInicio,
      fechaFin,
      especialistaId,
      user?.sub,
      user?.rol,
    );
  }

  @Post('bloquear-dia')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  @RequirePermiso('editar_cita')
  bloquearDia(
    @Body() dto: BloquearDiaDto,
    @CurrentUser() user: ActorCitas,
  ) {
    if (dto.cancelarCitas && user.rol === 'ADMISION' && !user.permisos?.includes('cancelar_cita')) {
      throw new ForbiddenException('Sin permiso para cancelar las citas del día');
    }
    return this.calendarioService.bloquearDia(dto, user.sub);
  }

  @Patch('bloquear-dia/:id')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  @RequirePermiso('editar_cita')
  actualizarBloqueo(
    @Param('id') id: string,
    @Body() dto: ActualizarBloqueoDiaDto,
  ) {
    return this.calendarioService.actualizarBloqueo(id, dto);
  }

  @Delete('bloquear-dia/:id')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  @RequirePermiso('editar_cita')
  eliminarBloqueo(@Param('id') id: string) {
    return this.calendarioService.eliminarBloqueo(id);
  }

  @Get('dias-bloqueados')
  getDiasBloqueados(
    @Query('fechaInicio') fechaInicio?: string,
    @Query('fechaFin') fechaFin?: string,
  ) {
    return this.calendarioService.getDiasBloqueados(fechaInicio, fechaFin);
  }

  @Get('dias-bloqueados/todas')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  getTodasFechasBloqueadas() {
    return this.calendarioService.getTodasFechasBloqueadas();
  }
}
