import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { ActualizarPedidoDto } from './dto/pedido-resultado.dto';
import { assertPuedeDescargarConsulta } from './hce-access.policy';
import { generarOrdenPdf } from './orden-pdf.builder';

const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'pedidos');
const URL_PREFIX = '/uploads/pedidos/';
const EXTENSIONES = /\.(pdf|png|jpe?g|tiff?)$/i;
const MIME_TIPOS = ['application/pdf', 'image/png', 'image/jpeg', 'image/tiff'];

export interface ArchivoResultado {
  originalname: string;
  mimetype: string;
  buffer: Buffer;
}

@Injectable()
export class PedidosOrdenesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  private async findPedido(id: string) {
    const pedido = await this.prisma.pedidoExamen.findUnique({
      where: { id },
      include: {
        consulta: {
          select: {
            id: true,
            createdAt: true,
            firmada: true,
            paciente: {
              select: {
                id: true,
                nombres: true,
                apellidos: true,
                numeroIdentificacion: true,
              },
            },
            especialista: {
              select: { id: true, nombres: true, apellidos: true, especialidad: true },
            },
            cita: { select: { fecha: true, horaInicio: true } },
          },
        },
      },
    });
    if (!pedido) throw new NotFoundException('Pedido no encontrado');
    return pedido;
  }

  private validarArchivo(file?: ArchivoResultado): ArchivoResultado {
    if (!file?.buffer?.length) throw new BadRequestException('Debe adjuntar un archivo');
    if (!EXTENSIONES.test(path.extname(file.originalname)) || !MIME_TIPOS.includes(file.mimetype)) {
      throw new BadRequestException('Solo se permiten archivos PDF, PNG, JPG o TIFF');
    }
    return file;
  }

  private filenameFromUrl(url?: string | null): string {
    if (!url) throw new NotFoundException('El pedido no tiene un resultado adjunto');
    const filename = url.startsWith(URL_PREFIX) ? url.slice(URL_PREFIX.length) : '';
    if (!filename || !/^[\w-]+\.[a-z0-9]+$/i.test(filename)) {
      throw new BadRequestException('La ruta del resultado no es válida');
    }
    return filename;
  }

  private async auditar(accion: string, id: string, usuarioId?: string, detalle?: unknown) {
    await this.auditoria.registrar({
      usuarioId: usuarioId || 'SISTEMA',
      accion,
      entidad: 'PedidoExamen',
      entidadId: id,
      detalle,
    });
  }

  async actualizarResultado(id: string, dto: ActualizarPedidoDto, usuarioId?: string) {
    const pedido = await this.findPedido(id);
    if (dto.resultadoUrl) this.filenameFromUrl(dto.resultadoUrl);

    const datos: { estado?: string; resultadoUrl?: string } = {};
    if (dto.estado) datos.estado = dto.estado;
    if (dto.resultadoUrl) datos.resultadoUrl = dto.resultadoUrl;

    const actualizado = await this.prisma.pedidoExamen.update({ where: { id }, data: datos });
    await this.auditar('ACTUALIZAR_PEDIDO_EXAMEN', id, usuarioId, {
      consultaId: pedido.consultaId,
      ...datos,
    });
    return actualizado;
  }

  async subirResultado(id: string, file: ArchivoResultado | undefined, usuarioId?: string) {
    const pedido = await this.findPedido(id);
    const archivo = this.validarArchivo(file);

    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    const filename = `${randomUUID()}${path.extname(archivo.originalname).toLowerCase()}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, filename), archivo.buffer);
    const resultadoUrl = `${URL_PREFIX}${filename}`;

    const actualizado = await this.prisma.pedidoExamen.update({
      where: { id },
      data: { resultadoUrl, estado: 'REALIZADO' },
    });
    await this.auditar('SUBIR_RESULTADO_PEDIDO', id, usuarioId, {
      consultaId: pedido.consultaId,
      resultadoUrl,
      estado: 'REALIZADO',
    });
    return actualizado;
  }

  async rutaResultado(id: string, usuarioId?: string, userRol?: string) {
    const pedido = await this.findPedido(id);
    await assertPuedeDescargarConsulta(this.prisma, pedido.consultaId, usuarioId, userRol);
    const filename = this.filenameFromUrl(pedido.resultadoUrl);
    const filepath = path.join(UPLOAD_DIR, filename);
    if (!fs.existsSync(filepath)) throw new NotFoundException('El archivo de resultado no existe');
    return { filepath, filename };
  }

  async ordenPdf(id: string, usuarioId?: string, userRol?: string) {
    const pedido = await this.findPedido(id);
    await assertPuedeDescargarConsulta(this.prisma, pedido.consultaId, usuarioId, userRol);
    return { doc: generarOrdenPdf(pedido), filename: `orden-${pedido.id}.pdf` };
  }
}
