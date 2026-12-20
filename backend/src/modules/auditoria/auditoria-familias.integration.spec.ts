import { randomUUID } from 'node:crypto';
import { Global, Module, type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ConfigService } from '../../common/config.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { crearValidacionGlobal } from '../../common/pipes/validacion-global';
import { PrismaModule } from '../../common/prisma.module';
import { PrismaService } from '../../common/prisma.service';
import { ConsultoriosModule } from '../consultorios/consultorios.module';
import { EspecialidadesModule } from '../especialidades/especialidades.module';
import { FeriadosModule } from '../feriados/feriados.module';
import { HceConfigService } from '../hce/hce-config.service';
import { HcePatientGuard } from '../hce/hce-patient.guard';
import { HceTemplatesService } from '../hce/hce-templates.service';
import { HceController } from '../hce/hce.controller';
import { HceService } from '../hce/hce.service';
import { HorariosModule } from '../horarios/horarios.module';
import { PasantesModule } from '../pasantes/pasantes.module';
import { SedesModule } from '../sedes/sedes.module';
import { SegurosModule } from '../seguros/seguros.module';
import { AuditoriaModule } from './auditoria.module';

jest.setTimeout(60000);

/** En la aplicación lo provee `AppModule` para todos los módulos. */
@Global()
@Module({ providers: [ConfigService], exports: [ConfigService] })
class ConfiguracionGlobal {}

/** Cada tipo de registro debe encontrarse por su entidad e id, empezando por quién lo creó. */
describe('Historial por registro y familia (integración — TEST_DATABASE_URL)', () => {
  const marca = `fam-${randomUUID().slice(0, 8)}`;
  let app: INestApplication;
  let prisma: PrismaService;
  let url: string;
  const ids = { admin: '', cuenta: '', ficha: '', paciente: '', consulta: '' };
  const admin = () => ({ sub: ids.admin, email: `${marca}-admin@example.test`, rol: 'ADMISION_PRINCIPAL', roles: ['ADMIN'] });
  const especialista = () => ({ sub: ids.cuenta, email: `${marca}-esp@example.test`, rol: 'ESPECIALISTA', roles: ['ESPECIALISTA'] });
  let usuario: () => object = admin;

  async function pedir(metodo: string, ruta: string, cuerpo?: unknown) {
    const respuesta = await fetch(`${url}/${ruta}`, {
      method: metodo, headers: { 'Content-Type': 'application/json' },
      ...(cuerpo !== undefined && { body: JSON.stringify(cuerpo) }),
    });
    const texto = await respuesta.text();
    if (!respuesta.ok) throw new Error(`${metodo} ${ruta}: ${respuesta.status} ${texto}`);
    return texto ? JSON.parse(texto) : null;
  }

  /** Crea como `autor` y comprueba, como administración, que el ojo lo encontraría. */
  async function crear(autor: () => object, ruta: string, cuerpo: object, entidad: string, idHistorial?: string) {
    usuario = autor;
    const creado = await pedir('POST', ruta, cuerpo);
    usuario = admin;
    const historial = await pedir('GET', `auditoria/registro/${entidad}/${idHistorial ?? creado.id}`);
    expect(historial.eventos[0]).toMatchObject({ entidad, entidadId: idHistorial ?? creado.id });
    expect(historial.eventos[0].quien.correo).toContain(marca);
    expect(historial.datos).not.toBeNull();
    return { id: creado.id as string, historial };
  }

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [
        ConfiguracionGlobal, PrismaModule, AuditoriaModule, ConsultoriosModule, SedesModule, SegurosModule, EspecialidadesModule,
        FeriadosModule, HorariosModule, PasantesModule,
      ],
      controllers: [HceController],
      providers: [
        HcePatientGuard,
        { provide: HceService, useFactory: (cliente: PrismaService) => new HceService(cliente, {} as never, {} as never), inject: [PrismaService] },
        { provide: HceConfigService, useValue: {} },
        { provide: HceTemplatesService, useValue: {} },
      ],
    }).overrideGuard(JwtAuthGuard).useValue({ canActivate: (context: ExecutionContext) => {
      context.switchToHttp().getRequest().user = usuario();
      return true;
    } }).compile();
    app = modulo.createNestApplication({ logger: false });
    app.useGlobalPipes(crearValidacionGlobal());
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
    prisma = modulo.get(PrismaService);

    ids.admin = (await prisma.usuario.create({ data: { email: `${marca}-admin@example.test`, passwordHash: 'x', rol: 'ADMISION_PRINCIPAL' } })).id;
    await prisma.especialidad.create({ data: { nombre: marca } });
    await prisma.sede.create({ data: { nombre: marca } });
    const cuenta = await prisma.usuario.create({
      data: {
        email: `${marca}-esp@example.test`, passwordHash: 'x', rol: 'ESPECIALISTA',
        especialista: { create: {
          nombres: 'Especialista', apellidos: marca, tipoIdentificacion: 'PASAPORTE', numeroIdentificacion: `E-${marca}`,
          genero: 'OTRO', especialidad: marca, tituloProfesional: 'Médico', emailInstitucional: `${marca}-inst@example.test`,
          telefono: '0999999999', direccion: 'Ficticia', sede: marca, tienePasantes: true,
        } },
      },
      include: { especialista: true },
    });
    ids.cuenta = cuenta.id;
    ids.ficha = cuenta.especialista!.id;
    ids.paciente = (await prisma.paciente.create({ data: {
      nombres: 'Paciente', apellidos: marca, tipoIdentificacion: 'PASAPORTE', numeroIdentificacion: `P-${marca}`,
      genero: 'OTRO', fechaNacimiento: new Date('1990-01-01'), estadoCivil: 'SOLTERO', telefono: '0999999999',
      direccion: 'Ficticia', provincia: 'Manabí', canton: 'Manta', zona: 'URBANA', grupoSanguineo: 'O_POSITIVO', tipoSeguro: 'PARTICULAR',
      emergenciaNombre: 'Contacto', emergenciaTelefono: '0999999999', emergenciaParentesco: 'Otro',
    } })).id;
    // El especialista solo accede a la historia de pacientes con cita asignada.
    await prisma.cita.create({ data: {
      pacienteId: ids.paciente, especialistaId: ids.ficha, fecha: new Date('2091-03-05'), horaInicio: '08:00', horaFin: '08:30',
      duracionMinutos: 30, especialidad: marca, lugar: 'Consultorio', motivo: 'Control',
    } });
    ids.consulta = (await prisma.consultaHCE.create({ data: { pacienteId: ids.paciente, especialistaId: ids.ficha } })).id;
  });

  afterAll(async () => {
    try {
      const consultaId = ids.consulta;
      await prisma.auditoria.deleteMany({ where: { usuarioId: { in: [ids.admin, ids.cuenta] } } });
      for (const modelo of ['diagnostico', 'prescripcion', 'pedidoExamen', 'indicacion', 'examenMental'] as const) {
        await (prisma[modelo] as any).deleteMany({ where: { consultaId } });
      }
      for (const modelo of ['signoVital', 'habito', 'vacuna', 'alergia', 'antecedente'] as const) {
        await (prisma[modelo] as any).deleteMany({ where: { pacienteId: ids.paciente } });
      }
      await prisma.consultaHCE.deleteMany({ where: { id: consultaId } });
      await prisma.cita.deleteMany({ where: { pacienteId: ids.paciente } });
      await prisma.paciente.deleteMany({ where: { id: ids.paciente } });
      await prisma.pasante.deleteMany({ where: { especialistaId: ids.ficha } });
      await prisma.horarioEspecialista.deleteMany({ where: { especialistaId: ids.ficha } });
      await prisma.especialista.deleteMany({ where: { id: ids.ficha } });
      await prisma.usuario.deleteMany({ where: { id: { in: [ids.admin, ids.cuenta] } } });
      await prisma.especialidad.deleteMany({ where: { nombre: { startsWith: marca } } });
      await prisma.consultorio.deleteMany({ where: { nombre: marca } });
      await prisma.sede.deleteMany({ where: { nombre: { startsWith: marca } } });
      await prisma.seguro.deleteMany({ where: { nombre: marca } });
      await prisma.feriado.deleteMany({ where: { nombre: marca } });
    } finally {
      await app.close();
    }
  });

  it('historia clínica: diagnósticos, recetado, pedidos, signos, hábitos, vacunas, antecedentes y formularios', async () => {
    const consulta = `hce/consulta/${ids.consulta}`;
    const paciente = `hce/paciente/${ids.paciente}`;
    await crear(especialista, `${consulta}/diagnostico`, { codigoCIE10: 'G43', descripcion: 'Migraña', tipo: 'PRINCIPAL' }, 'Diagnostico');
    await crear(especialista, `${consulta}/prescripcion`, { medicamento: 'Ficticio', dosis: '1', frecuencia: 'diaria' }, 'Prescripcion');
    await crear(especialista, `${consulta}/pedido`, { tipo: 'LABORATORIO', descripcion: 'Biometría' }, 'PedidoExamen');
    await crear(especialista, `${consulta}/indicacion`, { tipo: 'GENERAL', descripcion: 'Reposo' }, 'Indicacion');
    await crear(especialista, `${paciente}/signo-vital`, { frecuenciaCardiaca: 70 }, 'SignoVital');
    await crear(especialista, `${paciente}/habitos`, { tipo: 'TABACO', afirmativo: false }, 'Habito');
    await crear(especialista, `${paciente}/vacunas`, { nombre: 'Influenza', fecha: '2021-01-10' }, 'Vacuna');
    await crear(especialista, `${paciente}/antecedentes`, { ambito: 'PERSONAL', categoria: 'CLINICO', descripcion: 'Antecedente ficticio' }, 'Antecedente');
    await crear(especialista, `${consulta}/examen-mental`, { conciencia: 'Alerta' }, 'ExamenMental', ids.consulta);

    // La historia de la consulta reúne lo que se le fue agregando.
    const { eventos } = await pedir('GET', `auditoria/registro/ConsultaHCE/${ids.consulta}`);
    expect(eventos.map((evento: any) => evento.entidad)).toEqual(expect.arrayContaining(['Diagnostico', 'Prescripcion', 'PedidoExamen', 'ExamenMental']));
    expect(eventos.map((evento: any) => evento.fecha)).toEqual(eventos.map((evento: any) => evento.fecha).sort());
  });

  it('especialista: pasantes y horarios, que también aparecen en su ficha', async () => {
    const pasante = await crear(admin, `pasantes/especialista/${ids.ficha}`, { nombres: 'Pasante', apellidos: marca, tipoIdentificacion: 'PASAPORTE', numeroIdentificacion: `S-${marca}` }, 'Pasante');
    const horario = await crear(admin, 'horarios', { especialistaId: ids.ficha, diaSemana: 1, horaInicio: '08:00', horaFin: '09:00', duracionMinutos: 60 }, 'HorarioEspecialista');
    await pedir('DELETE', `horarios/${horario.id}`);

    const borrado = await pedir('GET', `auditoria/registro/HorarioEspecialista/${horario.id}`);
    expect(borrado.datos).toBeNull();
    expect(borrado.eventos.at(-1)).toMatchObject({ accion: 'ELIMINAR_HORARIO', antes: { horaInicio: '08:00' } });
    const ficha = await pedir('GET', `auditoria/registro/Especialista/${ids.cuenta}`);
    expect(ficha.eventos.map((evento: any) => evento.entidadId)).toEqual(expect.arrayContaining([pasante.id, horario.id]));
  });

  it('catálogos: consultorios, sedes, seguros, especialidades y feriados, con antes y después al editar', async () => {
    const sede = await crear(admin, 'sedes', { nombre: `${marca}-nueva` }, 'Sede');
    await crear(admin, 'consultorios', { nombre: marca, sede: marca }, 'Consultorio');
    await crear(admin, 'seguros', { nombre: marca, tipo: 'PUBLICO' }, 'Seguro');
    await crear(admin, 'especialidades', { nombre: `${marca}-nueva` }, 'Especialidad');
    await crear(admin, 'feriados', { nombre: marca, fecha: '2091-05-04' }, 'Feriado');

    await pedir('PATCH', `sedes/${sede.id}`, { activo: false });
    const { eventos } = await pedir('GET', `auditoria/registro/Sede/${sede.id}`);
    expect(eventos.map((evento: any) => evento.accion)).toEqual(['CREAR_SEDE', 'ACTUALIZAR_SEDE']);
    expect(eventos[1]).toMatchObject({ antes: { activo: true }, despues: { activo: false } });
  });

  it('rechaza tipos que no son registros auditables', async () => {
    usuario = admin;
    await expect(pedir('GET', `auditoria/registro/RefreshToken/${ids.admin}`)).rejects.toThrow('404');
    await expect(pedir('GET', `auditoria/registro/constructor/${ids.admin}`)).rejects.toThrow('404');
  });
});
