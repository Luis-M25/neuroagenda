import { Controller, Get, Post, Patch, Delete, Body, Param, UseGuards } from '@nestjs/common';
import { FeriadosService } from './feriados.service';
import { CreateFeriadoDto } from './dto/create-feriado.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { exigirPermisoCancelar } from '../especialistas/bloqueo-grupal-citas';
import type { ActorCitas } from '../citas/citas-acceso';

@Controller('feriados')
@UseGuards(JwtAuthGuard, RolesGuard)
export class FeriadosController {
  constructor(private feriadosService: FeriadosService) {}

  @Get()
  @Roles('ADMISION_PRINCIPAL', 'ADMISION', 'ESPECIALISTA')
  findAll() {
    return this.feriadosService.findAll();
  }

  @Post()
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  create(@Body() dto: CreateFeriadoDto, @CurrentUser() user: ActorCitas) {
    exigirPermisoCancelar(dto.cancelarCitas, user);
    return this.feriadosService.create(dto, user.sub);
  }

  @Patch(':id')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  update(@Param('id') id: string, @Body() dto: Partial<CreateFeriadoDto>, @CurrentUser() user: ActorCitas) {
    exigirPermisoCancelar(dto.cancelarCitas, user);
    return this.feriadosService.update(id, dto, user.sub);
  }

  @Delete(':id')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  remove(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.feriadosService.remove(id, userId);
  }
}
