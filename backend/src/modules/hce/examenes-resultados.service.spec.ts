import { BadRequestException, ConflictException, ForbiddenException, NotFoundException, UnauthorizedException, ValidationPipe, type ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument } from '@cantoo/pdf-lib';
import type { PrismaService } from '../../common/prisma.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { SanitizePipe } from '../../common/pipes/sanitize.pipe';
import { ExamenesResultadosService } from './examenes-resultados.service';
import { HceExamenesController } from './hce-examenes.controller';
import { HcePatientGuard } from './hce-patient.guard';
import { HceService } from './hce.service';

jest.mock('isomorphic-dompurify', () => ({ sanitize: (texto: string) => texto }));

describe('Resultados de exámenes de la consulta', () => {
  const dto = { id: 'test-id', nombre: 'Examen de prueba', resultado: 'Resultado de prueba' };
  const consultaHCE = { findUnique: jest.fn(), findUniqueOrThrow: jest.fn() };
  const executeRaw = jest.fn();
  const examenes = { findUnique: jest.fn(), create: jest.fn(), findFirst: jest.fn() };
  const prisma = {
    consultaHCE, examenComplementario: examenes,
    $transaction: (operacion: (tx: unknown) => unknown) => operacion({
      consultaHCE, examenComplementario: examenes, auditoria: { create: jest.fn() }, $executeRaw: executeRaw,
    }),
  } as unknown as PrismaService;
  let bucket: string;
  let servicio: ExamenesResultadosService;
  let archivo: { originalname: string; mimetype: string; buffer: Buffer };

  beforeEach(async () => {
    jest.resetAllMocks();
    bucket = await mkdtemp(join(tmpdir(), 'neuroagenda-examen-test-'));
    const anterior = process.env.HCE_EXAMENES_BUCKET_DIR;
    process.env.HCE_EXAMENES_BUCKET_DIR = bucket;
    try {
      servicio = new ExamenesResultadosService(prisma);
    } finally {
      if (anterior === undefined) delete process.env.HCE_EXAMENES_BUCKET_DIR;
      else process.env.HCE_EXAMENES_BUCKET_DIR = anterior;
    }
    consultaHCE.findUnique.mockResolvedValue({ especialista: { usuarioId: 'titular' } });
    consultaHCE.findUniqueOrThrow.mockResolvedValue({ pacienteId: 'paciente-prueba' });
    executeRaw.mockResolvedValue(1);
    examenes.findUnique.mockResolvedValue(null);
    examenes.create.mockImplementation(async ({ data }) => data);
    const pdf = await PDFDocument.create();
    pdf.addPage();
    archivo = { originalname: 'prueba.pdf', mimetype: 'application/pdf', buffer: Buffer.from(await pdf.save()) };
  });

  afterEach(async () => rm(bucket, { recursive: true, force: true }));

  it('acepta texto obligatorio con o sin PDF y sirve los mismos bytes al titular', async () => {
    await expect(servicio.guardar('consulta', 'titular', dto)).resolves.toMatchObject({
      pacienteId: 'paciente-prueba', resultado: dto.resultado, storageKey: null,
    });
    const examen = await servicio.guardar('consulta', 'titular', dto, archivo);
    expect(await readdir(bucket)).toHaveLength(1);
    examenes.findFirst.mockResolvedValue({ storageKey: examen.storageKey, checksum: examen.checksum });
    await expect(servicio.descargar('consulta', dto.id, 'titular', 'ESPECIALISTA')).resolves.toEqual(archivo.buffer);
    expect(examenes.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { id: dto.id, consultaId: 'consulta' } }));
    const [nombre] = await readdir(bucket);
    await writeFile(join(bucket, nombre), Buffer.from('daño sintético'));
    await expect(servicio.descargar('consulta', dto.id, 'titular', 'ESPECIALISTA')).rejects.toThrow(/no coincide/);
  });

  it('rechaza un resultado vacío, un PDF falso, otro especialista y una nueva escritura después de firmar', async () => {
    await expect(servicio.guardar('consulta', 'titular', { ...dto, resultado: ' ' })).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.guardar('consulta', 'titular', dto, { ...archivo, buffer: Buffer.from('no PDF') })).rejects.toBeInstanceOf(BadRequestException);
    await expect(servicio.guardar('consulta', 'otro', dto, archivo)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(servicio.descargar('consulta', dto.id, 'otro', 'ESPECIALISTA')).rejects.toBeInstanceOf(ForbiddenException);
    executeRaw.mockResolvedValue(0);
    await expect(servicio.guardar('consulta', 'titular', dto, archivo)).rejects.toBeInstanceOf(ConflictException);
    expect(await readdir(bucket)).toEqual([]);
    expect(examenes.create).not.toHaveBeenCalled();
  });

  it('no duplica el archivo al reintentar y elimina el PDF de una escritura rechazada', async () => {
    const examen = await servicio.guardar('consulta', 'titular', dto, archivo);
    examenes.findUnique.mockResolvedValueOnce(examen);
    await expect(servicio.guardar('consulta', 'titular', dto, archivo)).resolves.toEqual(examen);
    examenes.create.mockRejectedValueOnce(new Error('falló la escritura'));
    examenes.findFirst.mockResolvedValue(null);
    await expect(servicio.guardar('consulta', 'titular', { ...dto, id: 'otro-examen' }, archivo)).rejects.toThrow('falló la escritura');
    expect(await readdir(bucket)).toHaveLength(1);
    await expect(servicio.descargar('consulta', 'otro-examen', 'titular', 'ESPECIALISTA')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('no escribe adjuntos antiguos cuando la consulta está firmada o el paciente no coincide', async () => {
    const datos = { pacienteId: 'otro-paciente', nombre: dto.nombre };
    await expect(servicio.guardarAdjunto('consulta', 'titular', datos, archivo)).rejects.toBeInstanceOf(BadRequestException);
    executeRaw.mockResolvedValue(0);
    await expect(servicio.guardarAdjunto('consulta', 'titular', { ...datos, pacienteId: 'paciente-prueba' }, archivo))
      .rejects.toBeInstanceOf(ConflictException);
    expect(examenes.create).not.toHaveBeenCalled();
  });

  it('recibe multipart con las validaciones globales y descarga el PDF por HTTP', async () => {
    const modulo = await Test.createTestingModule({
      controllers: [HceExamenesController],
      providers: [
        { provide: HceService, useValue: {} },
        { provide: ExamenesResultadosService, useValue: servicio },
      ],
    }).overrideGuard(HcePatientGuard).useValue({ canActivate: () => true })
      .overrideGuard(JwtAuthGuard).useValue({
        canActivate: (ctx: ExecutionContext) => {
          const req = ctx.switchToHttp().getRequest();
          if (!req.headers.authorization) throw new UnauthorizedException();
          const [sub, rol] = req.headers.authorization.split(':');
          req.user = { sub, rol };
          return true;
        },
      }).compile();
    const app = modulo.createNestApplication({ logger: false });
    app.useGlobalPipes(new SanitizePipe(), new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    try {
      await app.listen(0, '127.0.0.1');
      const base = `${await app.getUrl()}/hce/consulta/consulta/examenes`;
      const headers = { authorization: 'titular:ESPECIALISTA' };
      const id = randomUUID();
      const datos = new FormData();
      datos.set('id', id);
      datos.set('nombre', dto.nombre);
      datos.set('resultado', '  ');
      expect((await fetch(`${base}/resultado`, { method: 'POST', headers, body: datos })).status).toBe(400);
      datos.set('resultado', dto.resultado);
      datos.set('archivo', new Blob([new Uint8Array(archivo.buffer)], { type: 'application/pdf' }), 'prueba.pdf');
      expect((await fetch(`${base}/resultado`, { method: 'POST', headers, body: datos })).status).toBe(201);
      const { storageKey } = examenes.create.mock.lastCall![0].data;
      examenes.findFirst.mockResolvedValue({ storageKey });
      const url = `${base}/${id}/resultado.pdf`;
      expect((await fetch(url)).status).toBe(401);
      expect((await fetch(url, { headers: { authorization: 'otro:ESPECIALISTA' } })).status).toBe(403);
      const descarga = await fetch(url, { headers });
      expect(descarga.status).toBe(200);
      expect(descarga.headers.get('cache-control')).toBe('private, no-store');
      expect(Buffer.from(await descarga.arrayBuffer())).toEqual(archivo.buffer);

      const adjunto = new FormData();
      adjunto.set('pacienteId', 'paciente-prueba');
      adjunto.set('nombre', 'Adjunto de compatibilidad');
      adjunto.set('archivo', new Blob([new Uint8Array(archivo.buffer)], { type: 'application/pdf' }), 'prueba.pdf');
      const rutaAdjunto = `${await app.getUrl()}/hce/consulta/consulta/examen`;
      const guardarAdjunto = (authorization?: string) => fetch(rutaAdjunto, {
        method: 'POST', headers: authorization ? { authorization } : {}, body: adjunto,
      });
      expect((await guardarAdjunto()).status).toBe(401);
      expect((await guardarAdjunto('usuario:ADMISION')).status).toBe(403);
      expect((await guardarAdjunto('otro:ESPECIALISTA')).status).toBe(403);
      expect(examenes.create).toHaveBeenCalledTimes(1);

      const respuesta = await guardarAdjunto(headers.authorization);
      expect(respuesta.status).toBe(201);
      expect(await respuesta.json()).toMatchObject({
        pacienteId: 'paciente-prueba', tipo: 'EXAMEN', archivoUrl: null,
        storageKey: expect.stringMatching(/^resultados-examenes\//),
      });
      expect(await readdir(bucket)).toHaveLength(2);
    } finally {
      await app.close();
    }
  });
});
