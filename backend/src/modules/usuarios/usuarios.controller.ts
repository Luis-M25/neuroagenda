import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermiso } from '../../common/decorators/permissions.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { DisableUsuarioDto } from './dto/disable-usuario.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { UsuariosService } from './usuarios.service';
import { exigirPermisoCancelar } from '../especialistas/bloqueo-grupal-citas';
import type { ActorCitas } from '../citas/citas-acceso';

@ApiTags('Usuarios')
@ApiBearerAuth()
@Controller('usuarios')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN', 'ADMISION_PRINCIPAL')
export class UsuariosController {
  constructor(private readonly usuarios: UsuariosService) {}

  @Get()
  @ApiOperation({ summary: 'Listar todos los usuarios del sistema' })
  findAll() {
    return this.usuarios.findAll();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener usuario por ID' })
  findOne(@Param('id') id: string) {
    return this.usuarios.findOne(id);
  }

  @Patch(':id/disable')
  @RequirePermiso('gestionar_permisos')
  @ApiOperation({ summary: 'Habilitar o deshabilitar el acceso de un usuario' })
  cambiarEstado(@Param('id') id: string, @Body() dto: DisableUsuarioDto, @CurrentUser() actor: ActorCitas) {
    exigirPermisoCancelar(dto.cancelarCitas, actor);
    return this.usuarios.cambiarEstado(id, !dto.disable, actor.sub, dto);
  }

  @Post(':id/reset-password')
  @RequirePermiso('gestionar_permisos')
  @ApiOperation({ summary: 'Restablecer contraseña y revocar las sesiones de un usuario' })
  restablecerPassword(@Param('id') id: string, @Body() dto: ResetPasswordDto, @CurrentUser('sub') actorId: string) {
    return this.usuarios.restablecerPassword(id, dto.password, actorId);
  }
}
