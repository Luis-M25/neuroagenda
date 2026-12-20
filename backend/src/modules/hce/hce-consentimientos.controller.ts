import { Body, Controller, Get, Header, Param, Post, Req, StreamableFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsString, Matches, MaxLength } from 'class-validator';
import type { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { ConsentimientosArchivoService, MAX_ARCHIVO_CONSENTIMIENTO } from './consentimientos-archivo.service';
import type { ArchivoResultadoExamen } from './examenes-resultados.service';
import { HcePatientGuard } from './hce-patient.guard';

export class SubirConsentimientoDto {
  @IsString()
  @Matches(/\S/, { message: 'Escriba el nombre del consentimiento.' })
  @MaxLength(250)
  titulo: string;
}

// La ruta completa va en cada método: `HcePatientGuard` autoriza según la ruta `consulta/:id…`.
@Controller('hce')
@UseGuards(JwtAuthGuard, RolesGuard, HcePatientGuard)
export class HceConsentimientosController {
  constructor(private readonly consentimientos: ConsentimientosArchivoService) {}

  @Post('consulta/:id/consentimientos')
  @Roles('ESPECIALISTA')
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: MAX_ARCHIVO_CONSENTIMIENTO, files: 1, fields: 1 } }))
  subir(@Param('id') id: string, @CurrentUser('sub') userId: string,
    @Body() dto: SubirConsentimientoDto, @Req() req: Request & { file?: ArchivoResultadoExamen }) {
    return this.consentimientos.guardar(id, userId, dto.titulo, req.file);
  }

  @Get('consulta/:id/consentimientos/:consentimientoId/archivo')
  @Roles('ADMIN', 'AUDITOR', 'ADMISION_PRINCIPAL', 'ESPECIALISTA')
  @Header('Cache-Control', 'private, no-store')
  async descargar(@Param('id') id: string, @Param('consentimientoId') consentimientoId: string,
    @CurrentUser('sub') userId: string, @CurrentUser('rol') rol: string) {
    const { buffer, tipo, extension } = await this.consentimientos.leer(id, consentimientoId, userId, rol);
    return new StreamableFile(buffer, { type: tipo, disposition: `attachment; filename="consentimiento${extension}"` });
  }
}
