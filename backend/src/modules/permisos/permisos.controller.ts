import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermiso } from '../../common/decorators/permissions.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PermisosService } from './permisos.service';
import { ActualizarPermisosRolDto } from './dto/actualizar-permisos-rol.dto';

@ApiTags('Permisos')
@Controller('permisos')
@UseGuards(JwtAuthGuard, RolesGuard)
@ApiBearerAuth()
export class PermisosController {
  constructor(private svc: PermisosService) {}

  @Get()
  @Roles('ADMIN', 'ADMISION_PRINCIPAL')
  @RequirePermiso('gestionar_permisos')
  @ApiOperation({ summary: 'Lista todos los permisos del sistema' })
  listar() {
    return this.svc.listar();
  }

  @Get('me')
  @ApiOperation({ summary: 'Permisos efectivos del usuario actual' })
  mios(@CurrentUser() { roles, permisos }: { roles: string[]; permisos: string[] }) {
    return { roles, permisos };
  }

  @Get('roles')
  @Roles('ADMIN', 'ADMISION_PRINCIPAL')
  @RequirePermiso('gestionar_permisos')
  @ApiOperation({ summary: 'Lista todos los roles con sus permisos' })
  async listarRoles() {
    return this.svc.listarRoles();
  }

  @Get('roles/:id')
  @Roles('ADMIN', 'ADMISION_PRINCIPAL')
  @RequirePermiso('gestionar_permisos')
  @ApiOperation({ summary: 'Obtiene permisos de un rol específico' })
  async obtenerPermisosRol(@Param('id') id: string) {
    return this.svc.obtenerPermisosPorRol(id);
  }

  @Put('roles/:id/permisos')
  @ApiOperation({ summary: 'Actualiza los permisos asignados a un rol' })
  @Roles('ADMIN', 'ADMISION_PRINCIPAL')
  @RequirePermiso('gestionar_permisos')
  async actualizarPermisosRol(
    @Param('id') id: string,
    @Body() body: ActualizarPermisosRolDto,
    @CurrentUser('sub') actorId: string,
  ) {
    return this.svc.actualizarPermisosRol(id, body.permisoIds, actorId);
  }
}
