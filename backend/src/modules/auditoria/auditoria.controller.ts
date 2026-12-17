import { Controller, Get, Header, Param, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ConsultaAuditoriaService } from './consulta-auditoria.service';
import { ConsultarAuditoriaDto } from './dto/consultar-auditoria.dto';
import type { Actor } from './presentar-auditoria';

/** Solo cuentas administrativas: el especialista y el resto de roles no ven el registro. */
@Controller('auditoria')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN', 'ADMISION_PRINCIPAL', 'ADMISION')
export class AuditoriaController {
  constructor(private readonly consulta: ConsultaAuditoriaService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  listar(@Query() filtros: ConsultarAuditoriaDto, @CurrentUser() lector: Actor) {
    return this.consulta.listar(filtros, lector);
  }

  /** Datos completos de un registro y todo lo que le ha pasado, desde su creación. */
  @Get('registro/:entidad/:id')
  @Header('Cache-Control', 'private, no-store')
  registro(@Param('entidad') entidad: string, @Param('id') id: string, @CurrentUser() lector: Actor) {
    return this.consulta.registro(entidad, id, lector);
  }

  @Get('acciones')
  acciones() {
    return this.consulta.acciones();
  }
}
