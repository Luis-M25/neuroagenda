import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { ActualizarPedidoDto } from './dto/pedido-resultado.dto';
import { assertPuedeDescargarConsulta, escribirConsultaEditable } from './hce-access.policy';
import type { Prisma } from '../../generated/prisma/client';
import { generarOrdenPdf } from './orden-pdf.builder';
import { rutaUploads } from '../../common/utils/deposito-hce';

const UPLOAD_DIR = rutaUploads('pedidos');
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

  private async auditar(tx: Prisma.TransactionClient, accion: string, id: string, usuarioId?: string, detalle?: unknown) {
    await this.auditoria.registrar({
      usuarioId: usuarioId || 'SISTEMA',
      accion,
      entidad: 'PedidoExamen',
      entidadId: id,
      detalle,
    }, tx);
  }

  async actualizarResultado(id: string, dto: ActualizarPedidoDto, usuarioId?: string) {
    const pedido = await this.findPedido(id);
    if (dto.resultadoUrl && dto.resultadoUrl !== pedido.resultadoUrl) {
      throw new BadRequestException('Adjunta el resultado en el pedido correspondiente');
    }
    return escribirConsultaEditable(this.prisma, pedido.consultaId, async (tx) => {
      const actualizado = await tx.pedidoExamen.update({ where: { id }, data: { estado: dto.estado } });
      await this.auditar(tx, 'ACTUALIZAR_PEDIDO_EXAMEN', id, usuarioId, { consultaId: pedido.consultaId, estado: dto.estado });
      return actualizado;
    });
  }

  async subirResultado(id: string, file: ArchivoResultado | undefined, usuarioId?: string) {
    const pedido = await this.findPedido(id);
    const archivo = this.validarArchivo(file);

    const filename = `${randomUUID()}${path.extname(archivo.originalname).toLowerCase()}`;
    const filepath = path.join(UPLOAD_DIR, filename);
    const resultadoUrl = `${URL_PREFIX}${filename}`;
    let escrito = false;
    try {
      return await escribirConsultaEditable(this.prisma, pedido.consultaId, async (tx) => {
        await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });
        const destino = await fs.promises.open(filepath, 'wx', 0o600);
        escrito = true;
        try {
          await destino.writeFile(archivo.buffer);
          await destino.sync();
        } finally {
          await destino.close();
        }
        const data = { resultadoUrl, estado: 'REALIZADO' };
        const actualizado = await tx.pedidoExamen.update({ where: { id }, data });
        await this.auditar(tx, 'SUBIR_RESULTADO_PEDIDO', id, usuarioId, { consultaId: pedido.consultaId, ...data });
        return actualizado;
      });
    } catch (error) {
      if (escrito) {
        const registrado = await this.prisma.pedidoExamen.findFirst({ where: { resultadoUrl }, select: { id: true } })
          .catch(() => undefined);
        if (registrado === null) await fs.promises.unlink(filepath).catch(() => undefined);
      }
      throw error;
    }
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
    return { doc: generarOrdenPdf(pedido), filename: `Orden_${pedido.id}.pdf` };
  }
}
