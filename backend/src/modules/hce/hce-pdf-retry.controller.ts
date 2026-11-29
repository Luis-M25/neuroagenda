import { Controller, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { HceService } from './hce.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@ApiTags('HCE')
@ApiBearerAuth()
@Controller('hce')
@UseGuards(JwtAuthGuard, RolesGuard)
export class HcePdfRetryController {
  constructor(private hceService: HceService) {}

  @Post('consulta/:id/pdf/regenerar')
  @Roles('ESPECIALISTA', 'ADMISION_PRINCIPAL', 'AUDITOR')
  @ApiOperation({ summary: 'Reintentar la generacion del PDF de una consulta cerrada' })
  async regenerarPdfConsulta(
    @Param('id') id: string,
    @CurrentUser('sub') userId?: string,
    @CurrentUser('rol') userRol?: string,
  ) {
    await this.hceService.assertPuedeDescargarConsulta(id, userId, userRol);
    return this.hceService.regenerarPdfCerrada(id);
  }
}
