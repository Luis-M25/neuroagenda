import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Global, Module, type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PDFDocument } from '@cantoo/pdf-lib';
import { ConfigService } from '../../common/config.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { crearValidacionGlobal } from '../../common/pipes/validacion-global';
import { PrismaModule } from '../../common/prisma.module';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaModule } from '../auditoria/auditoria.module';
import { PacientesService } from '../pacientes/pacientes.service';
import { UpdatePacienteDto } from '../pacientes/dto/create-paciente.dto';
import { ConsentimientosArchivoService } from './consentimientos-archivo.service';
import { ExamenesResultadosService } from './examenes-resultados.service';
import { HceConfigService } from './hce-config.service';
import { HceConsentimientosController } from './hce-consentimientos.controller';
import { HcePatientGuard } from './hce-patient.guard';
import { HceTemplatesService } from './hce-templates.service';
import { HceController } from './hce.controller';
import { HceService } from './hce.service';

jest.setTimeout(60000);

@Global()
@Module({ providers: [ConfigService], exports: [ConfigService] })
class ConfiguracionGlobal {}

describe('Secciones de la historia clínica (integración — TEST_DATABASE_URL)', () => {
  const marca = `sec-${randomUUID().slice(0, 8)}`;
  let app: INestApplication;
  let prisma: PrismaService;
  let url: string;
  let deposito: string;
  const anterior = process.env.HCE_EXAMENES_BUCKET_DIR;
  const ids = { cuenta: '', ficha: '', otra: '', paciente: '', consulta: '' };
  let rol = 'ESPECIALISTA';
  let sub = () => ids.cuenta;

  const pedir = async (metodo: string, ruta: string, cuerpo?: unknown) => {
    const formulario = cuerpo instanceof FormData;
    const respuesta = await fetch(`${url}/${ruta}`, {
      method: metodo, headers: formulario ? {} : { 'Content-Type': 'application/json' },
      ...(cuerpo !== undefined && { body: formulario ? cuerpo : JSON.stringify(cuerpo) }),
    });
    const bytes = Buffer.from(await respuesta.arrayBuffer());
    const esJson = respuesta.headers.get('content-type')?.includes('application/json');
    return { estado: respuesta.status, bytes, datos: esJson ? JSON.parse(bytes.toString()) : null };
  };

  const archivo = (contenido: Uint8Array, nombre: string, tipo: string, titulo = 'Consentimiento firmado') => {
    const datos = new FormData();
    datos.set('titulo', titulo);
    datos.set('archivo', new Blob([new Uint8Array(contenido)], { type: tipo }), nombre);
    return datos;
  };

  beforeAll(async () => {
    deposito = await mkdtemp(join(tmpdir(), 'na-consentimientos-'));
    process.env.HCE_EXAMENES_BUCKET_DIR = deposito;
    const modulo = await Test.createTestingModule({
      imports: [ConfiguracionGlobal, PrismaModule, AuditoriaModule],
      controllers: [HceController, HceConsentimientosController],
      providers: [
        HcePatientGuard, ExamenesResultadosService, ConsentimientosArchivoService,
        { provide: HceService, useFactory: (cliente: PrismaService) => new HceService(cliente, {} as never, {} as never), inject: [PrismaService] },
        { provide: HceConfigService, useValue: {} },
        { provide: HceTemplatesService, useValue: {} },
      ],
    }).overrideGuard(JwtAuthGuard).useValue({ canActivate: (context: ExecutionContext) => {
      context.switchToHttp().getRequest().user = { sub: sub(), email: `${marca}@example.test`, rol, roles: [rol] };
      return true;
    } }).compile();
    app = modulo.createNestApplication({ logger: false });
    app.useGlobalPipes(crearValidacionGlobal());
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
    prisma = modulo.get(PrismaService);

    const especialista = (sufijo: string) => prisma.usuario.create({
      data: {
        email: `${marca}-${sufijo}@example.test`, passwordHash: 'x', rol: 'ESPECIALISTA',
        especialista: { create: {
          nombres: 'Especialista', apellidos: marca, tipoIdentificacion: 'PASAPORTE', numeroIdentificacion: `${sufijo}-${marca}`,
          genero: 'OTRO', especialidad: marca, tituloProfesional: 'Médico', emailInstitucional: `${marca}-${sufijo}-i@example.test`,
          telefono: '0999999999', direccion: 'Ficticia', sede: marca,
        } },
      },
      include: { especialista: true },
    });
    await prisma.especialidad.create({ data: { nombre: marca } });
    await prisma.sede.create({ data: { nombre: marca } });
    const titular = await especialista('titular');
    ids.cuenta = titular.id;
    ids.ficha = titular.especialista!.id;
    ids.otra = (await especialista('otra')).id;
    ids.paciente = (await prisma.paciente.create({ data: {
      nombres: 'Paciente', apellidos: marca, tipoIdentificacion: 'PASAPORTE', numeroIdentificacion: `P-${marca}`,
      genero: 'OTRO', fechaNacimiento: new Date('1990-01-01'), estadoCivil: 'SOLTERO', telefono: '0999999999',
      direccion: 'Ficticia', provincia: 'Manabí', canton: 'Manta', zona: 'URBANA', grupoSanguineo: 'O_POSITIVO', tipoSeguro: 'PARTICULAR',
      emergenciaNombre: 'Contacto', emergenciaTelefono: '0999999999', emergenciaParentesco: 'Otro',
    } })).id;
    await prisma.cita.create({ data: {
      pacienteId: ids.paciente, especialistaId: ids.ficha, fecha: new Date('2091-03-05'), horaInicio: '08:00', horaFin: '08:30',
      duracionMinutos: 30, especialidad: marca, lugar: 'Consultorio', motivo: 'Control',
    } });
    ids.consulta = (await prisma.consultaHCE.create({ data: { pacienteId: ids.paciente, especialistaId: ids.ficha } })).id;
  });

  afterAll(async () => {
    try {
      const pacienteId = ids.paciente;
      await prisma.auditoria.deleteMany({ where: { usuarioId: { in: [ids.cuenta, ids.otra] } } });
      await prisma.consentimiento.deleteMany({ where: { pacienteId } });
      await prisma.indicacion.deleteMany({ where: { consultaId: ids.consulta } });
      await prisma.vacuna.deleteMany({ where: { pacienteId } });
      await prisma.alergia.deleteMany({ where: { pacienteId } });
      await prisma.antecedente.deleteMany({ where: { pacienteId } });
      await prisma.consultaHCE.deleteMany({ where: { pacienteId } });
      await prisma.cita.deleteMany({ where: { pacienteId } });
      await prisma.paciente.deleteMany({ where: { id: pacienteId } });
      await prisma.especialista.deleteMany({ where: { especialidad: marca } });
      await prisma.usuario.deleteMany({ where: { id: { in: [ids.cuenta, ids.otra] } } });
      await prisma.especialidad.deleteMany({ where: { nombre: marca } });
      await prisma.sede.deleteMany({ where: { nombre: marca } });
    } finally {
      await app.close();
      if (anterior === undefined) delete process.env.HCE_EXAMENES_BUCKET_DIR;
      else process.env.HCE_EXAMENES_BUCKET_DIR = anterior;
      await rm(deposito, { recursive: true, force: true });
    }
  });

  it('alergias, indicaciones y vacunas: sin valores inventados y con fechas pasadas', async () => {
    const alergia = await pedir('POST', `hce/paciente/${ids.paciente}/alergias`, { nombre: 'Polen', descripcion: 'Estornudos' });
    expect(alergia.datos).toMatchObject({ nombre: 'Polen', descripcion: 'Estornudos', tipo: '', gravedad: '' });
    expect((await pedir('POST', `hce/paciente/${ids.paciente}/alergias`, { nombre: ' ' })).estado).toBe(400);

    const indicacion = await pedir('POST', `hce/consulta/${ids.consulta}/indicacion`, { nombre: 'Reposo', descripcion: '48 horas' });
    expect(indicacion.datos).toMatchObject({ nombre: 'Reposo', tipo: '' });

    const vacuna = await pedir('POST', `hce/paciente/${ids.paciente}/vacunas`, { nombre: 'Influenza', fecha: '2015-06-30', observacion: 'Sin reacción' });
    expect(vacuna.datos).toMatchObject({ observacion: 'Sin reacción', fecha: '2015-06-30T00:00:00.000Z', dosis: null, lote: null });
    expect((await pedir('POST', `hce/paciente/${ids.paciente}/vacunas`, { nombre: 'Influenza', fecha: '2999-01-01' })).estado).toBe(400);
  });

  it('la ficha del paciente guarda la alergia con nombre y descripción, sin repetirla', async () => {
    const cuerpo = { alergias: ['Látex'], alergiasNuevas: [{ nombre: 'Látex', descripcion: 'Dermatitis' }] };
    const dto = await crearValidacionGlobal().transform(cuerpo, { type: 'body', metatype: UpdatePacienteDto });
    const servicio = new PacientesService(prisma, { registrar: jest.fn() } as never);
    await servicio.update(ids.paciente, dto, ids.cuenta);
    await servicio.update(ids.paciente, dto, ids.cuenta);
    const filas = await prisma.alergia.findMany({ where: { pacienteId: ids.paciente, nombre: 'Látex' } });
    expect(filas).toHaveLength(1);
    expect(filas[0]).toMatchObject({ descripcion: 'Dermatitis', tipo: '', gravedad: '' });
  });

  it('consentimientos: valida el archivo, autoriza la descarga y detecta alteraciones', async () => {
    const ruta = `hce/consulta/${ids.consulta}/consentimientos`;
    const documento = await PDFDocument.create();
    documento.addPage();
    const pdf = await documento.save();

    expect((await pedir('POST', ruta, archivo(Buffer.from('MZ'), 'x.exe', 'application/octet-stream'))).estado).toBe(400);
    expect((await pedir('POST', ruta, archivo(Buffer.from('no es imagen'), 'x.png', 'image/png'))).estado).toBe(400);
    expect((await pedir('POST', ruta, archivo(Buffer.alloc(10 * 1024 * 1024 + 1), 'x.pdf', 'application/pdf'))).estado).toBe(413);
    expect((await pedir('POST', ruta, { titulo: 'Sin archivo' })).estado).toBe(400);
    expect(await readdir(deposito)).toHaveLength(0);

    const creado = await pedir('POST', ruta, archivo(pdf, 'firmado.pdf', 'application/pdf'));
    expect(creado.estado).toBe(201);
    expect(creado.datos).toMatchObject({ titulo: 'Consentimiento firmado', adjunto: true, firmado: false, tipo: '' });
    expect(creado.datos).not.toHaveProperty('storageKey');
    const fila = await prisma.consentimiento.findUniqueOrThrow({ where: { id: creado.datos.id } });
    expect(fila.checksum).toMatch(/^[a-f0-9]{64}$/);
    expect(fila.archivoUrl).toBeNull();

    const descarga = `${ruta}/${creado.datos.id}/archivo`;
    const bajado = await pedir('GET', descarga);
    expect(bajado.estado).toBe(200);
    expect(bajado.bytes.equals(Buffer.from(pdf))).toBe(true);

    sub = () => ids.otra;
    expect((await pedir('GET', descarga)).estado).toBe(403);
    expect((await pedir('POST', ruta, archivo(pdf, 'a.pdf', 'application/pdf'))).estado).toBe(403);
    sub = () => ids.cuenta;
    rol = 'ENFERMERO';
    expect((await pedir('GET', descarga)).estado).toBe(403);
    rol = 'ESPECIALISTA';

    await writeFile(join(deposito, fila.storageKey!.split('/')[1]), 'alterado');
    expect((await pedir('GET', descarga)).estado).toBe(409);

    await prisma.consultaHCE.update({ where: { id: ids.consulta }, data: { firmada: true } });
    expect((await pedir('POST', ruta, archivo(pdf, 'tarde.pdf', 'application/pdf'))).estado).toBe(409);
    expect(await readdir(deposito)).toHaveLength(1);
  });
});
