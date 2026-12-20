import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ArrayUnique, IsArray, IsString, ArrayMaxSize } from 'class-validator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { MODULOS_HCE } from './modulos-hce';
import { PlantillaModulosHceService } from './plantilla-modulos-hce.service';

class GuardarPlantillaModulosDto {
  @IsArray()
  @ArrayMaxSize(MODULOS_HCE.length)
  @ArrayUnique()
  @IsString({ each: true })
  modulos: string[];
}

@Controller('hce/admin/plantilla-modulos')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMISION_PRINCIPAL', 'ADMISION')
export class PlantillaModulosHceController {
  constructor(private readonly plantilla: PlantillaModulosHceService) {}

  @Get()
  consultar() {
    return this.plantilla.consultar();
  }

  @Put()
  @Roles('ADMISION_PRINCIPAL')
  guardar(@Body() dto: GuardarPlantillaModulosDto) {
    return this.plantilla.guardar(dto.modulos);
  }
}
