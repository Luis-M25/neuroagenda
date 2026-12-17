import { Controller, Get, Post, Patch, Delete, Body, Param, Query, UseGuards } from '@nestjs/common';
import { AdminsService } from './admins.service';
import { AccesoCuentaService } from './acceso-cuenta.service';
import type { Actor } from './acceso-cuenta';
import { CreateAdminDto, UpdateAdminDto } from './dto/create-admin.dto';
import { CreatePorteroDto } from './dto/create-portero.dto';
import { CreateAuditorDto } from './dto/create-auditor.dto';
import { CreateEnfermeroDto } from './dto/create-enfermero.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RequirePermiso } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('admins')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AdminsController {
  constructor(
    private adminsService: AdminsService,
    private accesoCuentaService: AccesoCuentaService,
  ) {}

  @Post()
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  @RequirePermiso('gestionar_administradores')
  create(@Body() dto: CreateAdminDto, @CurrentUser() actor: Actor) {
    return this.adminsService.create(dto, actor);
  }

  @Get()
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  @RequirePermiso('gestionar_administradores')
  findAll() {
    return this.adminsService.findAll();
  }

  @Get('acceso')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  @RequirePermiso('gestionar_administradores')
  acceso(@CurrentUser() actor: Actor, @Query('cuentaId') cuentaId?: string) {
    return this.accesoCuentaService.consultar(actor, cuentaId);
  }

  // Auditores
  @Get('auditores')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  findAllAuditores() {
    return this.adminsService.findAllAuditores();
  }

  @Post('auditores')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  createAuditor(@Body() dto: CreateAuditorDto, @CurrentUser('sub') userId: string) {
    return this.adminsService.createAuditor(dto, userId);
  }

  @Delete('auditores/:id')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  removeAuditor(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.adminsService.removeAuditor(id, userId);
  }

  // Porteros (static routes before :id)
  @Get('porteros')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  findAllPorteros() {
    return this.adminsService.findAllPorteros();
  }

  @Post('porteros')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  createPortero(@Body() dto: CreatePorteroDto, @CurrentUser('sub') userId: string) {
    return this.adminsService.createPortero(dto, userId);
  }

  // Enfermeros (static routes before :id)
  @Get('enfermeros')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  findAllEnfermeros() {
    return this.adminsService.findAllEnfermeros();
  }

  @Post('enfermeros')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  createEnfermero(@Body() dto: CreateEnfermeroDto, @CurrentUser('sub') userId: string) {
    return this.adminsService.createEnfermero(dto, userId);
  }

  @Get(':id')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  findOne(@Param('id') id: string) {
    return this.adminsService.findOne(id);
  }

  @Patch(':id')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  @RequirePermiso('gestionar_administradores')
  update(@Param('id') id: string, @Body() dto: UpdateAdminDto, @CurrentUser() actor: Actor) {
    return this.adminsService.update(id, dto, actor);
  }

  @Delete(':id')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  @RequirePermiso('gestionar_administradores')
  remove(@Param('id') id: string, @CurrentUser() actor: Actor) {
    return this.adminsService.remove(id, actor);
  }

  @Delete('porteros/:id')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  removePortero(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.adminsService.removePortero(id, userId);
  }

  @Delete('enfermeros/:id')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  removeEnfermero(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.adminsService.removeEnfermero(id, userId);
  }
}
