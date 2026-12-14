import { BadRequestException, Body, Controller, Get, Header, Param, Post, Req, StreamableFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsDateString, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';
import type { Request } from 'express';
import { extname } from 'node:path';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { RegistrarExamenesDto } from './dto/registrar-examenes.dto';
import { HcePatientGuard } from './hce-patient.guard';
import { HceService } from './hce.service';
import { ExamenesResultadosService, MAX_PDF_EXAMEN, tiposAdjunto, type ArchivoResultadoExamen } from './examenes-resultados.service';

class GuardarResultadoExamenDto {
  @IsUUID('4')
  id: string;

  @IsString()
  @Matches(/\S/, { message: 'El nombre del examen es obligatorio.' })
  @MaxLength(500)
  nombre: string;

  @IsString()
  @Matches(/\S/, { message: 'Los resultados son obligatorios.' })
  @MaxLength(10_000)
  resultado: string;
}

class SubirExamenDto {
  @IsString()
  @Matches(/\S/)
  pacienteId: string;

  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  nombre: string;

  @IsOptional()
  @IsString()
  @MaxLength(10_000)
  resultados?: string;

  @IsOptional()
  @IsDateString()
  fechaResultado?: string;

  @IsOptional()
  @IsString()
  fase?: string;
}

@Controller('hce/consulta/:id')
@UseGuards(JwtAuthGuard, RolesGuard, HcePatientGuard)
@Roles('ESPECIALISTA')
export class HceExamenesController {
  constructor(private readonly hce: HceService, private readonly resultados: ExamenesResultadosService) {}

  @Post('examenes')
  registrar(@Param('id') id: string, @CurrentUser('sub') userId: string, @Body() dto: RegistrarExamenesDto) {
    return this.hce.registrarExamenes(id, userId, dto.nombres);
  }

  @Post('examen')
  @UseInterceptors(FileInterceptor('archivo', {
    limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 5 },
    fileFilter: (_req, file, callback) => {
      const extension = extname(file.originalname).toLowerCase();
      if (tiposAdjunto[extension] === file.mimetype) callback(null, true);
      else callback(new BadRequestException('Tipo de archivo no permitido. Solo PDF, PNG, JPG, TIFF, DICOM.'), false);
    },
  }))
  subirAdjunto(@Param('id') id: string, @CurrentUser('sub') userId: string,
    @Body() dto: SubirExamenDto, @Req() req: Request & { file?: ArchivoResultadoExamen }) {
    return this.resultados.guardarAdjunto(id, userId, dto, req.file);
  }

  @Post('examenes/resultado')
  @UseInterceptors(FileInterceptor('archivo', { limits: { fileSize: MAX_PDF_EXAMEN, files: 1, fields: 3 } }))
  async guardarResultado(@Param('id') id: string, @CurrentUser('sub') userId: string,
    @Body() dto: GuardarResultadoExamenDto, @Req() req: Request & { file?: ArchivoResultadoExamen }) {
    const examen = await this.resultados.guardar(id, userId, dto, req.file);
    return { id: examen.id, nombre: examen.nombre, resultado: examen.resultado, fecha: examen.fecha, tipo: examen.tipo, adjunto: !!examen.storageKey };
  }

  @Get('examenes/:examenId/resultado.pdf')
  @Roles('ADMIN', 'AUDITOR', 'ADMISION_PRINCIPAL', 'ESPECIALISTA')
  @Header('Cache-Control', 'private, no-store')
  async descargarResultado(@Param('id') id: string, @Param('examenId') examenId: string,
    @CurrentUser('sub') userId: string, @CurrentUser('rol') rol: string) {
    const buffer = await this.resultados.descargar(id, examenId, userId, rol);
    return new StreamableFile(buffer, { type: 'application/pdf', disposition: 'attachment; filename="resultado-examen.pdf"' });
  }

  @Get('examenes/:examenId/archivo')
  @Roles('ADMIN', 'AUDITOR', 'ADMISION_PRINCIPAL', 'ESPECIALISTA')
  @Header('Cache-Control', 'private, no-store')
  async descargarAdjunto(@Param('id') id: string, @Param('examenId') examenId: string,
    @CurrentUser('sub') userId: string, @CurrentUser('rol') rol: string) {
    const { buffer, tipo, extension } = await this.resultados.leerAdjunto(id, examenId, userId, rol);
    return new StreamableFile(buffer, { type: tipo, disposition: `attachment; filename="resultado-examen${extension}"` });
  }
}
