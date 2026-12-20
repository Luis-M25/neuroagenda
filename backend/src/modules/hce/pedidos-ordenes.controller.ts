import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import * as fs from 'fs';
import { extname } from 'path';
import { Response } from 'express';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ActualizarPedidoDto } from './dto/pedido-resultado.dto';
import { PedidosOrdenesService } from './pedidos-ordenes.service';
import { HcePatientGuard } from './hce-patient.guard';

const ROLES_EDICION = ['ESPECIALISTA'];
const ROLES_LECTURA = ['ADMISION_PRINCIPAL', 'ESPECIALISTA', 'AUDITOR', 'ADMIN'];

const MIME_RESULTADO: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
};

@ApiTags('HCE')
@ApiBearerAuth()
@Controller('hce')
@UseGuards(JwtAuthGuard, RolesGuard, HcePatientGuard)
export class PedidosOrdenesController {
  constructor(private readonly pedidos: PedidosOrdenesService) {}

  @Patch('pedido/:id/resultado')
  @Roles(...ROLES_EDICION)
  @ApiOperation({ summary: 'Actualizar estado y ruta del resultado de un pedido' })
  actualizarResultado(
    @Param('id') id: string,
    @Body() dto: ActualizarPedidoDto,
    @CurrentUser('sub') usuarioId?: string,
  ) {
    return this.pedidos.actualizarResultado(id, dto, usuarioId);
  }

  @Post('pedido/:id/resultado/archivo')
  @Roles(...ROLES_EDICION)
  @ApiOperation({ summary: 'Adjuntar el archivo de resultado de un pedido' })
  @UseInterceptors(
    FileInterceptor('archivo', {
      limits: { fileSize: 25 * 1024 * 1024 },
      fileFilter: (_req, file, cb) => {
        const permitido = /\.(pdf|png|jpe?g|tiff?)$/i.test(file.originalname);
        cb(permitido ? null : new BadRequestException('Solo PDF, PNG, JPG o TIFF'), permitido);
      },
    }),
  )
  subirResultado(
    @Param('id') id: string,
    @UploadedFile() archivo: any,
    @CurrentUser('sub') usuarioId?: string,
  ) {
    return this.pedidos.subirResultado(id, archivo, usuarioId);
  }

  @Get('pedido/:id/resultado')
  @Roles(...ROLES_LECTURA)
  @ApiOperation({ summary: 'Descargar el resultado adjunto a un pedido' })
  async descargarResultado(
    @Param('id') id: string,
    @Res() res: Response,
    @CurrentUser('sub') usuarioId?: string,
    @CurrentUser('rol') userRol?: string,
  ) {
    const { filepath, filename } = await this.pedidos.rutaResultado(id, usuarioId, userRol);
    res.setHeader('Content-Type', MIME_RESULTADO[extname(filename).toLowerCase()] || 'application/octet-stream');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    const stream = fs.createReadStream(filepath);
    stream.on('error', () => {
      if (!res.headersSent) res.status(404).end('Archivo no encontrado');
    });
    stream.pipe(res);
  }

  @Get('pedido/:id/orden/pdf')
  @Roles(...ROLES_LECTURA)
  @ApiOperation({ summary: 'Generar el PDF de la orden médica' })
  async descargarOrdenPdf(
    @Param('id') id: string,
    @Res() res: Response,
    @CurrentUser('sub') usuarioId?: string,
    @CurrentUser('rol') userRol?: string,
  ) {
    const { doc, filename } = await this.pedidos.ordenPdf(id, usuarioId, userRol);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    doc.pipe(res);
    doc.end();
  }
}
