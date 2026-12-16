import { BadRequestException, ForbiddenException, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { existsSync } from 'node:fs';
import * as bcrypt from 'bcryptjs';
import type { PrismaService } from '../../common/prisma.service';
import { fechaHoyEc, fechaIsoValida } from '../../common/utils/date-ec.utils';
import { rutaUploads } from '../../common/utils/deposito-hce';
import type { GenerarCertificadoDto } from './dto/hce-clinico.dto';
import { buildCertificadoPdf, type CertificadoPdfDatos } from './certificado-pdf.builder';
import { faltaPdfOriginal, guardarVersionFirmada, hashDocumento, verificarVersionFirmada } from './documento-firmado.version';

const tipoAsistencia = 'CERTIFICADO_ASISTENCIA';
const diaMs = 86_400_000;
const rutaCertificado = (id: string) => rutaUploads('hce', `certificado-${id}.pdf`);
const referencia = (id: string) => `CERTIFICADO_MEDICO:${id}`;
const fechaLarga = new Intl.DateTimeFormat('es-EC', { dateStyle: 'long', timeZone: 'UTC' });
const formatearDia = (dia: string) => fechaLarga.format(new Date(`${dia}T00:00:00Z`));

function calcularReposo(dto: GenerarCertificadoDto, ahora: Date) {
  if (dto.tipo !== 'REPOSO') return {};
  const inicio = dto.fechaInicio?.slice(0, 10) ?? fechaHoyEc(ahora);
  const fin = dto.fechaFin?.slice(0, 10);
  if (!fechaIsoValida(inicio) || (fin !== undefined && !fechaIsoValida(fin))) {
    throw new BadRequestException('Indique las fechas de reposo en formato de día calendario');
  }
  const fechaInicio = new Date(`${inicio}T00:00:00Z`);
  const fechaFin = fin ? new Date(`${fin}T00:00:00Z`)
    : new Date(fechaInicio.getTime() + (Number(dto.diasReposo) - 1) * diaMs);
  const diasReposo = (fechaFin.getTime() - fechaInicio.getTime()) / diaMs + 1;
  if (!Number.isInteger(diasReposo) || diasReposo < 1 || (dto.diasReposo != null && dto.diasReposo !== diasReposo)) {
    throw new BadRequestException('Los días de reposo no coinciden con las fechas indicadas');
  }
  return { diasReposo, fechaInicio, fechaFin };
}

export class HceCertificadosService {
  private readonly logger = new Logger(HceCertificadosService.name);

  constructor(private readonly prisma: PrismaService) {}

  private async autenticar(consultaId: string, password: string, usuarioId: string, rol: string) {
    const consulta = await this.prisma.consultaHCE.findUnique({
      where: { id: consultaId },
      include: {
        paciente: { select: { nombres: true, apellidos: true, numeroIdentificacion: true } },
        especialista: { include: { usuario: { select: { passwordHash: true } } } },
        cita: { select: { fecha: true, horaInicio: true } },
      },
    });
    if (!consulta) throw new NotFoundException('Consulta no encontrada');
    if (rol !== 'ESPECIALISTA' || !usuarioId || consulta.especialista.usuarioId !== usuarioId) {
      throw new ForbiddenException('Solo el especialista titular puede emitir el certificado');
    }
    if (!consulta.firmada) throw new BadRequestException('La consulta debe estar firmada para emitir el certificado');
    const hash = consulta.especialista.usuario?.passwordHash;
    if (!hash || !await bcrypt.compare(password, hash)) throw new UnauthorizedException('No se pudo verificar la contraseña');
    return consulta;
  }

  async emitir(consultaId: string, dto: GenerarCertificadoDto, usuarioId: string, rol: string, compatibilidad = false) {
    const consulta = await this.autenticar(consultaId, dto.password, usuarioId, rol);
    if (compatibilidad) {
      try {
        const pdfUrl = await this.descargarAsistencia(consultaId);
        return { ok: true, pdfUrl };
      } catch (error) {
        if (!(error instanceof NotFoundException)) throw error;
      }
    }
    const ahora = new Date();
    const reposo = calcularReposo(dto, ahora);
    const certificado = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "ConsultaHCE" WHERE id = ${consultaId} FOR UPDATE`;
      if (compatibilidad) {
        const anterior = await tx.certificadoMedico.findFirst({
          where: { consultaId, tipo: 'ASISTENCIA' }, orderBy: { createdAt: 'desc' },
        });
        if (anterior) return anterior;
      }
      const creado = await tx.certificadoMedico.create({
        data: {
          consultaId, pacienteId: consulta.pacienteId, especialistaId: consulta.especialistaId,
          tipo: dto.tipo, motivo: dto.motivo, observaciones: dto.observaciones, ...reposo,
        },
      });
      const esp = consulta.especialista;
      const fechaConsulta = consulta.cita?.fecha.toISOString().slice(0, 10) ?? fechaHoyEc(consulta.createdAt);
      const hora = consulta.cita?.horaInicio;
      const contenido: CertificadoPdfDatos = {
        certificadoId: creado.id, consultaId, tipo: creado.tipo,
        profesional: [esp.primerNombre, esp.segundoNombre, esp.primerApellido, esp.segundoApellido]
          .filter(Boolean).join(' ') || `${esp.nombres} ${esp.apellidos}`,
        especialidad: esp.especialidad || 'Medicina', codigoMsp: esp.codigoMsp,
        paciente: `${consulta.paciente.nombres} ${consulta.paciente.apellidos}`,
        identificacion: consulta.paciente.numeroIdentificacion,
        fechaEmision: formatearDia(fechaHoyEc(ahora)),
        comparecencia: reposo.fechaInicio && reposo.fechaFin
          ? `requiere reposo médico por ${reposo.diasReposo} día(s), desde el ${fechaLarga.format(reposo.fechaInicio)} hasta el ${fechaLarga.format(reposo.fechaFin)}.`
          : `asistió a consulta médica el día ${formatearDia(fechaConsulta)}${hora ? ` a las ${hora}` : ''}.`,
        motivo: creado.motivo, observaciones: creado.observaciones,
      };
      const snapshot = JSON.stringify(contenido);
      const hash = hashDocumento(snapshot);
      await guardarVersionFirmada(tx, consultaId, usuarioId, referencia(creado.id), snapshot);
      await tx.firma.create({ data: {
        consultaId, usuarioId, tipo: `CERTIFICADO_${creado.tipo}`, hashDocumento: hash, algoritmoHash: 'sha256', fechaFirma: ahora,
      } });
      return tx.certificadoMedico.update({ where: { id: creado.id }, data: { hashDocumento: hash } });
    });
    let pdfUrl: string | null = null;
    try {
      pdfUrl = await this.descargar(certificado.id);
    } catch {
      this.logger.warn('Certificado firmado con PDF pendiente');
    }
    return compatibilidad ? { ok: true, pdfUrl, pdfPendiente: !pdfUrl }
      : { ...certificado, archivoPdfUrl: pdfUrl, pdfPendiente: !pdfUrl };
  }

  async descargar(id: string): Promise<string> {
    const certificado = await this.prisma.certificadoMedico.findUnique({ where: { id } });
    if (!certificado) throw new NotFoundException('Certificado no encontrado');
    if (certificado.archivoPdfUrl && existsSync(certificado.archivoPdfUrl)) return certificado.archivoPdfUrl;
    const ruta = rutaCertificado(id);
    if (!existsSync(ruta)) {
      const datos = await verificarVersionFirmada<CertificadoPdfDatos>(
        this.prisma, certificado, referencia(id), `CERTIFICADO_${certificado.tipo}`,
      );
      await buildCertificadoPdf(datos, certificado.hashDocumento!, ruta);
    }
    await this.prisma.certificadoMedico.update({ where: { id }, data: { archivoPdfUrl: ruta } });
    return ruta;
  }

  async descargarAsistencia(consultaId: string): Promise<string> {
    const firmas = await this.prisma.firma.findMany({
      where: { consultaId, tipo: tipoAsistencia }, select: { hashDocumento: true },
    });
    const anterior = rutaCertificado(consultaId);
    if (firmas.length && existsSync(anterior)) return anterior;
    const certificados = await this.prisma.certificadoMedico.findMany({
      where: { consultaId, tipo: 'ASISTENCIA' },
      select: { id: true, hashDocumento: true }, orderBy: { createdAt: 'desc' },
    });
    if (firmas.some((firma) => !certificados.some((certificado) => certificado.hashDocumento === firma.hashDocumento))) {
      throw faltaPdfOriginal();
    }
    const emitido = certificados.find(({ hashDocumento }) => hashDocumento && firmas.some((firma) => firma.hashDocumento === hashDocumento));
    if (!emitido) throw new NotFoundException('El certificado no ha sido generado para esta consulta');
    return this.descargar(emitido.id);
  }
}
