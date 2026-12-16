import { Controller, Get, Post, Patch, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { PasantesService } from './pasantes.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CreatePasanteDto, UpdatePasanteDto } from './dto/pasante.dto';

type Actor = { sub: string; rol: string };

@Controller('pasantes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMISION_PRINCIPAL', 'ADMISION', 'ESPECIALISTA')
export class PasantesController {
  constructor(private pasantesService: PasantesService) {}

  @Get('especialista/:especialistaId')
  findAll(@Param('especialistaId') especialistaId: string, @CurrentUser() user: Actor) {
    return this.pasantesService.findAll(especialistaId, user.sub, user.rol);
  }

  @Post('especialista/:especialistaId')
  create(@Param('especialistaId') especialistaId: string, @Body() dto: CreatePasanteDto, @CurrentUser() user: Actor) {
    return this.pasantesService.create(especialistaId, dto, user.sub, user.rol);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdatePasanteDto, @CurrentUser() user: Actor) {
    return this.pasantesService.update(id, dto, user.sub, user.rol);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: Actor) {
    return this.pasantesService.remove(id, user.sub, user.rol);
  }
}
