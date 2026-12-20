import { Body, Controller, Get, Param, Patch, Post, Put, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { EstadoMedicamentoDto, MedicamentoCatalogoDto } from './dto/medicamento-catalogo.dto';
import { ActorMedicamentos, MedicamentosCatalogoService } from './medicamentos-catalogo.service';

@Controller('hce/medicamentos')
@UseGuards(JwtAuthGuard)
export class MedicamentosCatalogoController {
  constructor(private catalogo: MedicamentosCatalogoService) {}

  @Get('mi-catalogo')
  propios(@CurrentUser() actor: ActorMedicamentos) {
    return this.catalogo.listarPropios(actor);
  }

  @Get()
  listar(@CurrentUser() actor: ActorMedicamentos) {
    return this.catalogo.listarAdministracion(actor);
  }

  @Post()
  crear(
    @CurrentUser() actor: ActorMedicamentos,
    @Body() dto: MedicamentoCatalogoDto,
  ) {
    return this.catalogo.guardar(actor, dto);
  }

  @Put(':id')
  editar(
    @CurrentUser() actor: ActorMedicamentos,
    @Param('id') id: string, @Body() dto: MedicamentoCatalogoDto,
  ) {
    return this.catalogo.guardar(actor, dto, id);
  }

  @Patch(':id/estado')
  estado(
    @CurrentUser() actor: ActorMedicamentos,
    @Param('id') id: string, @Body() dto: EstadoMedicamentoDto,
  ) {
    return this.catalogo.cambiarEstado(actor, id, dto.activo);
  }
}
