import { Controller, Get, Post, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiBadRequestResponse,
} from '@nestjs/swagger';
import { CitasService } from './citas.service';
import { CreateCitaDto } from './dto/create-cita.dto';
import { CreateProtocoloDto } from './dto/create-protocolo.dto';
import { UpdateCitaDto } from './dto/update-cita.dto';
import { UpdateCitaEstadoDto, ReagendarCitaDto, ReagendarMasivoDto } from './dto/actions.dto';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { RequirePermiso } from '../../common/decorators/permissions.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CitaFiltersDto } from './dto/queries.dto';
import type { ActorCitas } from './citas-acceso';

@ApiTags('Citas')
@ApiBearerAuth()
@Controller('citas')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CitasController {
  constructor(private citasService: CitasService) {}

  @Post()
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  @RequirePermiso('crear_cita')
  @ApiOperation({ summary: 'Crear cita', description: 'Crea una nueva cita médica' })
  @ApiResponse({ status: 201, description: 'Cita creada exitosamente' })
  @ApiBadRequestResponse({ description: 'Datos inválidos' })
  create(@Body() dto: CreateCitaDto, @CurrentUser('sub') userId: string) {
    return this.citasService.create(dto, userId);
  }

  @Post('protocolo')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  @RequirePermiso('crear_cita')
  @ApiOperation({ summary: 'Crear protocolo', description: 'Crea todas las citas de un protocolo de forma atómica' })
  @ApiResponse({ status: 201, description: 'Protocolo creado exitosamente' })
  crearProtocolo(@Body() dto: CreateProtocoloDto, @CurrentUser('sub') userId: string) {
    return this.citasService.crearProtocolo(dto.citas, userId);
  }

  @Get()
  @ApiOperation({ summary: 'Listar citas', description: 'Obtiene todas las citas con filtros opcionales' })
  @ApiResponse({ status: 200, description: 'Listado de citas' })
  findAll(@Query() filtros: CitaFiltersDto, @CurrentUser() user: ActorCitas) {
    return this.citasService.findAll(filtros, user);
  }

  @Get('pagina')
  @Roles('ADMIN', 'ADMISION_PRINCIPAL', 'ADMISION')
  @ApiOperation({ summary: 'Listar citas paginadas', description: 'Listado administrativo paginado con total de coincidencias' })
  @ApiResponse({ status: 200, description: 'Página de citas' })
  findPaginado(@Query() filtros: CitaFiltersDto, @CurrentUser() user: ActorCitas) {
    return this.citasService.findAllPaginado(filtros, user);
  }

  @Get('hoy')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Citas del día', description: 'Obtiene las citas programadas para hoy' })
  @ApiResponse({ status: 200, description: 'Listado de citas del día' })
  getCitasDelDia(@CurrentUser() user: ActorCitas) {
    return this.citasService.getCitasDelDia(user);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Obtener cita', description: 'Obtiene una cita por su ID' })
  @ApiResponse({ status: 200, description: 'Cita encontrada' })
  @ApiUnauthorizedResponse({ description: 'No autorizado' })
  findOne(@Param('id') id: string, @CurrentUser() user: ActorCitas) {
    return this.citasService.findOne(id, user);
  }

  @Patch(':id')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  @RequirePermiso('editar_cita')
  @ApiOperation({ summary: 'Actualizar cita', description: 'Actualiza los datos de una cita existente' })
  @ApiResponse({ status: 200, description: 'Cita actualizada exitosamente' })
  @ApiBadRequestResponse({ description: 'Datos inválidos' })
  update(@Param('id') id: string, @Body() dto: UpdateCitaDto, @CurrentUser('sub') userId: string) {
    return this.citasService.update(id, dto, userId);
  }

  @Patch(':id/estado')
  @ApiOperation({ summary: 'Actualizar estado de cita', description: 'Cambia el estado de una cita' })
  @ApiResponse({ status: 200, description: 'Estado actualizado exitosamente' })
  @ApiBadRequestResponse({ description: 'Datos inválidos' })
  updateEstado(
    @Param('id') id: string,
    @Body() dto: UpdateCitaEstadoDto,
    @CurrentUser() user: ActorCitas,
  ) {
    return this.citasService.updateEstado(id, dto, user.sub, user.rol, user.permisos);
  }

  @Post('reagendar/masivo')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  @RequirePermiso('reagendar_cita')
  @ApiOperation({ summary: 'Reagendar masivo', description: 'Reagenda múltiples citas de forma masiva' })
  @ApiResponse({ status: 200, description: 'Reagendamiento masivo completado' })
  @ApiBadRequestResponse({ description: 'Datos inválidos' })
  reagendarMasivo(@Body() dto: ReagendarMasivoDto, @CurrentUser('sub') userId: string) {
    return this.citasService.reagendarMasivo(dto, userId);
  }

  @Post(':id/reagendar')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  @RequirePermiso('reagendar_cita')
  @ApiOperation({ summary: 'Reagendar cita', description: 'Reagenda una cita para una nueva fecha/hora' })
  @ApiResponse({ status: 200, description: 'Cita reagendada exitosamente' })
  @ApiBadRequestResponse({ description: 'Datos inválidos' })
  reagendar(@Param('id') id: string, @Body() dto: ReagendarCitaDto, @CurrentUser('sub') userId: string) {
    return this.citasService.reagendar(id, dto, userId);
  }

  @Patch(':id/liberar-horario')
  @Roles('ADMISION_PRINCIPAL', 'ADMISION')
  @ApiOperation({ summary: 'Liberar horario', description: 'Libera el horario de una cita cancelada' })
  @ApiResponse({ status: 200, description: 'Horario liberado exitosamente' })
  liberarHorario(@Param('id') id: string, @CurrentUser('sub') userId: string) {
    return this.citasService.liberarHorario(id, userId);
  }
}
