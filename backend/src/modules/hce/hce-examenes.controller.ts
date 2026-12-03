import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { RegistrarExamenesDto } from './dto/registrar-examenes.dto';
import { HcePatientGuard } from './hce-patient.guard';
import { HceService } from './hce.service';

@Controller('hce/consulta/:id/examenes')
@UseGuards(JwtAuthGuard, RolesGuard, HcePatientGuard)
@Roles('ESPECIALISTA')
export class HceExamenesController {
  constructor(private readonly hce: HceService) {}

  @Post()
  registrar(@Param('id') id: string, @CurrentUser('sub') userId: string, @Body() dto: RegistrarExamenesDto) {
    return this.hce.registrarExamenes(id, userId, dto.nombres);
  }
}
