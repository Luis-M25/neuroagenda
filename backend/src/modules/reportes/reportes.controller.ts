import { Controller, Get, Header, Query, Param, Req, Res, UseGuards } from '@nestjs/common';
import { Request, Response } from 'express';
import * as yazl from 'yazl';
import { ReportesService } from './reportes.service';
import { DiagnosticosPacienteService } from './diagnosticos-paciente.service';
import { DiagnosticosAnaliticaService } from './diagnosticos-analitica.service';
import { exportarAnaliticaDiagnosticos } from './diagnosticos-analitica.export';
import { nombreCsv } from './reportes-csv';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuditoriaService } from '../auditoria/auditoria.service';
import {
  AsistenciasQueryDto,
  BuscarPacientesHcQueryDto,
  DashboardQueryDto,
  DiagnosticosPacienteQueryDto,
  DiagnosticosPdfQueryDto,
  ExportarReporteQueryDto,
  FiltrosDiagnosticosDto,
  OpcionesDiagnosticosQueryDto,
  PacientesPorDiagnosticoQueryDto,
  RangoDiagnosticosDto,
  RegistroHcQueryDto,
} from './dto/reportes-query.dto';

@Controller('reportes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMISION_PRINCIPAL', 'ADMISION', 'AUDITOR')
export class ReportesController {
  constructor(
    private reportesService: ReportesService,
    private auditoriaService: AuditoriaService,
    private diagnosticosPaciente: DiagnosticosPacienteService,
    private diagnosticosAnalitica: DiagnosticosAnaliticaService,
  ) {}

  @Get('dashboard')
  getDashboard(@Query() { fecha, fechaInicio, fechaFin }: DashboardQueryDto) {
    return this.reportesService.getDashboard(fechaInicio ?? fecha, fechaFin);
  }

  @Get('no-asistidos')
  getNoAsistidos(
    @Query('especialidad') especialidad?: string,
    @Query('fechaInicio') fechaInicio?: string,
    @Query('fechaFin') fechaFin?: string,
  ) {
    return this.reportesService.getNoAsistidos(especialidad, fechaInicio, fechaFin);
  }

  @Get('citas-por-especialista')
  getCitasPorEspecialista(
    @Query('fechaInicio') fechaInicio?: string,
    @Query('fechaFin') fechaFin?: string,
  ) {
    return this.reportesService.getCitasPorEspecialista(fechaInicio, fechaFin);
  }

  @Get('asistencias-por-paciente')
  getAsistenciasPorPaciente(@Query() query: AsistenciasQueryDto) {
    return this.reportesService.getAsistencias(query);
  }

  @Get('diagnosticos-por-paciente/:id')
  @Roles('ADMIN', 'ADMISION_PRINCIPAL', 'AUDITOR')
  @Header('Cache-Control', 'no-store')
  async getDiagnosticosPorPaciente(
    @Param('id') pacienteId: string,
    @Query() query: DiagnosticosPacienteQueryDto,
    @CurrentUser('sub') usuarioId: string,
  ) {
    const resultado = await this.diagnosticosPaciente.consultar(pacienteId, query);
    await this.auditoriaService.registrar({
      usuarioId,
      accion: 'CONSULTAR_REPORTE_DIAGNOSTICOS',
      entidad: 'Paciente',
      entidadId: pacienteId,
      detalle: { fechaInicio: query.fechaInicio, fechaFin: query.fechaFin, pagina: query.page },
    });
    return resultado;
  }

  @Get('diagnosticos/codigos')
  @Roles('ADMIN', 'ADMISION_PRINCIPAL', 'AUDITOR')
  @Header('Cache-Control', 'no-store')
  getCodigosDiagnosticos(@Query() query: RangoDiagnosticosDto) {
    return this.diagnosticosPaciente.listarCodigos(query);
  }

  @Get('diagnosticos/opciones')
  @Roles('ADMIN', 'ADMISION_PRINCIPAL', 'AUDITOR')
  @Header('Cache-Control', 'no-store')
  getOpcionesDiagnosticos(@Query() query: OpcionesDiagnosticosQueryDto) {
    return query.vista ? this.diagnosticosAnalitica.opciones(query) : this.diagnosticosPaciente.opciones(query);
  }

  @Get('diagnosticos/resumen')
  @Roles('ADMIN', 'ADMISION_PRINCIPAL', 'AUDITOR')
  @Header('Cache-Control', 'no-store')
  async getResumenDiagnosticos(@Query() query: FiltrosDiagnosticosDto, @CurrentUser('sub') usuarioId: string) {
    const resumen = query.modo === 'demografia' ? await this.diagnosticosAnalitica.demografia(query)
      : query.modo === 'analitica' ? await this.diagnosticosAnalitica.resumen(query)
        : await this.diagnosticosPaciente.resumir(query);
    await this.auditoriaService.registrar({
      usuarioId,
      accion: 'CONSULTAR_RESUMEN_DIAGNOSTICOS',
      entidad: 'Reporte',
      entidadId: 'resumen-diagnosticos',
      detalle: { fechaInicio: query.fechaInicio, fechaFin: query.fechaFin },
    });
    return resumen;
  }

  @Get('diagnosticos/pacientes')
  @Roles('ADMIN', 'ADMISION_PRINCIPAL', 'AUDITOR')
  @Header('Cache-Control', 'no-store')
  async getPacientesPorDiagnostico(
    @Query() query: PacientesPorDiagnosticoQueryDto,
    @CurrentUser('sub') usuarioId: string,
  ) {
    const resultado = query.vista === 'registros'
      ? await this.diagnosticosAnalitica.listar(query)
      : await this.diagnosticosPaciente.consultarPacientesPorDiagnostico(query,
        query.modo === 'analitica' ? await this.diagnosticosAnalitica.filtroValidado(query) : undefined);
    await this.auditoriaService.registrar({
      usuarioId,
      accion: query.vista === 'registros' ? 'CONSULTAR_REGISTROS_DIAGNOSTICOS' : 'CONSULTAR_PACIENTES_POR_DIAGNOSTICO',
      entidad: 'Reporte',
      entidadId: 'pacientes-por-diagnostico',
      detalle: { fechaInicio: query.fechaInicio, fechaFin: query.fechaFin, pagina: query.page },
    });
    return resultado;
  }

  @Get('diagnosticos/pdf')
  @Roles('ADMIN', 'ADMISION_PRINCIPAL', 'AUDITOR')
  @Header('Cache-Control', 'no-store')
  async descargarDiagnosticosPdf(
    @Query() query: DiagnosticosPdfQueryDto,
    @CurrentUser('sub') usuarioId: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    if (query.vista === 'analitica') {
      const data = await exportarAnaliticaDiagnosticos(this.diagnosticosAnalitica, query);
      await this.auditoriaService.registrar({
        usuarioId,
        accion: 'EXPORTAR_ANALITICA_DIAGNOSTICOS',
        entidad: 'Reporte',
        entidadId: 'analitica-diagnosticos',
        detalle: { fechaInicio: query.fechaInicio, fechaFin: query.fechaFin, formato: query.formato ?? 'pdf', contexto: query.contexto },
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
      res.type(data.tipo).attachment(data.nombre).send(data.contenido);
      return;
    }
    const data = await this.diagnosticosPaciente.generarPdf(query);
    await this.auditoriaService.registrar({
      usuarioId,
      accion: 'DESCARGAR_REPORTE_DIAGNOSTICOS_PDF',
      entidad: query.pacienteId ? 'Paciente' : 'Reporte',
      entidadId: query.pacienteId ?? 'diagnosticos',
      detalle: { fechaInicio: query.fechaInicio, fechaFin: query.fechaFin, total: data.total, pacientes: data.pacientes },
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${data.filename}"`);
    res.send(data.buffer);
  }

  @Get('asistencias-por-paciente/:id/pdf')
  async descargarAsistenciasPacientePdf(
    @Param('id') pacienteId: string,
    @Query() query: AsistenciasQueryDto,
    @CurrentUser('sub') userId: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const data = await this.reportesService.generarPdfAsistenciasPaciente(pacienteId, query);
    await this.auditoriaService.registrar({
      usuarioId: userId,
      accion: 'DESCARGAR_ASISTENCIAS_PACIENTE_PDF',
      entidad: 'Paciente',
      entidadId: pacienteId,
      detalle: { totalCitas: data.total },
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${data.filename}"`);
    res.send(data.buffer);
  }

  @Get('historias-clinicas')
  getRegistroHistoriasClinicas(@Query() query: RegistroHcQueryDto) {
    return this.reportesService.getRegistroHistoriasClinicas(query);
  }

  @Get('historias-clinicas/paciente/:id/registro-pdf')
  async descargarRegistroHcPacientePdf(
    @Param('id') pacienteId: string,
    @Query() query: RegistroHcQueryDto,
    @CurrentUser('sub') userId: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const data = await this.reportesService.generarPdfRegistroHcPaciente(pacienteId, query);
    await this.auditoriaService.registrar({
      usuarioId: userId,
      accion: 'DESCARGAR_REGISTRO_HC_PACIENTE_PDF',
      entidad: 'Paciente',
      entidadId: pacienteId,
      detalle: { totalHc: data.total },
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${data.filename}"`);
    res.send(data.buffer);
  }

  @Get('historias-clinicas/paciente/:id/pdf')
  async descargarHcPacientePdfUnificado(
    @Param('id') pacienteId: string,
    @CurrentUser('sub') userId: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const data = await this.reportesService.generarPdfUnificadoHcPaciente(pacienteId);
    await this.auditoriaService.registrar({
      usuarioId: userId,
      accion: 'DESCARGAR_HC_PACIENTE_PDF_UNIFICADO',
      entidad: 'Paciente',
      entidadId: pacienteId,
      detalle: {
        incluidas: data.incluidas,
        pendientesExcluidas: data.pendientes,
        pdfNoDisponibles: data.noDisponibles,
      },
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${data.filename}"`);
    res.setHeader('X-HC-Incluidas', String(data.incluidas));
    res.setHeader('X-HC-Excluidas', String(data.pendientes));
    res.setHeader('X-HC-No-Disponibles', String(data.noDisponibles));
    res.setHeader(
      'Access-Control-Expose-Headers',
      'Content-Disposition, X-HC-Incluidas, X-HC-Excluidas, X-HC-No-Disponibles',
    );
    res.send(data.buffer);
  }

  @Get('historias-clinicas/pacientes')
  buscarPacientesConHc(@Query() query: BuscarPacientesHcQueryDto) {
    return this.reportesService.buscarPacientesConHc(query);
  }

  @Get('historias-clinicas/paciente/:id/resumen')
  getResumenHcPaciente(@Param('id') pacienteId: string) {
    return this.reportesService.getResumenHcPaciente(pacienteId);
  }

  @Get('historias-clinicas/paciente/:id/zip')
  async descargarHcPacienteZip(
    @Param('id') pacienteId: string,
    @CurrentUser('sub') userId: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const data = await this.reportesService.prepararZipHcPaciente(pacienteId);

    await this.auditoriaService.registrar({
      usuarioId: userId,
      accion: 'DESCARGAR_HC_PACIENTE_ZIP',
      entidad: 'Paciente',
      entidadId: pacienteId,
      detalle: {
        incluidas: data.incluidas,
        pendientesExcluidas: data.pendientes,
        pdfNoDisponibles: data.noDisponibles,
      },
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${data.filename}"`);
    res.setHeader('X-HC-Incluidas', String(data.incluidas));
    res.setHeader('X-HC-Excluidas', String(data.pendientes));
    res.setHeader('X-HC-No-Disponibles', String(data.noDisponibles));
    res.setHeader(
      'Access-Control-Expose-Headers',
      'Content-Disposition, X-HC-Incluidas, X-HC-Excluidas, X-HC-No-Disponibles',
    );

    const zipFile = new yazl.ZipFile();
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      const finish = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };
      const fail = (error: Error) => {
        if (!settled) {
          settled = true;
          res.destroy(error);
          reject(error);
        }
      };

      zipFile.on('error', fail);
      zipFile.outputStream.on('error', fail);
      res.on('finish', finish);
      res.on('close', () => {
        if (res.writableEnded) finish();
        else fail(new Error('La descarga del ZIP fue interrumpida'));
      });
      zipFile.outputStream.pipe(res);

      for (const file of data.files) {
        // Los PDF ya están comprimidos; almacenarlos evita CPU innecesaria.
        zipFile.addFile(file.path, file.name, { compress: false });
      }
      zipFile.end();
    });
  }

  @Get('exportar-csv')
  async exportarCsv(@Query() query: ExportarReporteQueryDto, @Res() res: Response) {
    const csv = await this.reportesService.exportarCsv(query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${nombreCsv(query.tipo)}"`);
    res.send(csv);
  }
}
