import { randomUUID } from 'node:crypto';
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { crearValidacionGlobal } from '../../common/pipes/validacion-global';
import { PrismaModule } from '../../common/prisma.module';
import { PrismaService } from '../../common/prisma.service';
import { AuthController } from '../auth/auth.controller';
import { AuthService } from '../auth/auth.service';
import { HceConfigService } from '../hce/hce-config.service';
import { HcePatientGuard } from '../hce/hce-patient.guard';
import { HceTemplatesService } from '../hce/hce-templates.service';
import { HceController } from '../hce/hce.controller';
import { HceService } from '../hce/hce.service';
import { NotificacionesGateway } from '../notificaciones/websocket/notificaciones.gateway';
import { PacientesController } from '../pacientes/pacientes.controller';
import { PacientesService } from '../pacientes/pacientes.service';
import { UsuariosController } from '../usuarios/usuarios.controller';
import { UsuariosService } from '../usuarios/usuarios.service';
import { AuditoriaModule } from './auditoria.module';

jest.setTimeout(60000);

describe('Registro de auditoría por HTTP (integración — TEST_DATABASE_URL)', () => {
  const marca = `aud-${randomUUID().slice(0, 8)}`;
  let app: INestApplication;
  let prisma: PrismaService;
  let url: string;
  let usuario: Record<string, unknown>;
  const ids = { paciente: '', consulta: '', admin: '', especialista: '', ficha: '' };

  const comoAdmin = () => { usuario = { sub: ids.admin, email: `${marca}-admin@example.test`, rol: 'ADMISION_PRINCIPAL', roles: ['ADMIN'] }; };
  const comoEspecialista = () => { usuario = { sub: ids.especialista, email: `${marca}-esp@example.test`, rol: 'ESPECIALISTA', roles: ['ESPECIALISTA'] }; };
  const comoAdmision = () => { usuario = { sub: ids.admin, email: `${marca}-adm@example.test`, rol: 'ADMISION', roles: ['ADMISION'] }; };

  async function pedir(metodo: string, ruta: string, cuerpo?: unknown) {
    const respuesta = await fetch(`${url}/${ruta}`, {
      method: metodo,
      headers: { 'Content-Type': 'application/json' },
      ...(cuerpo !== undefined && { body: JSON.stringify(cuerpo) }),
    });
    const texto = await respuesta.text();
    return { estado: respuesta.status, datos: texto ? JSON.parse(texto) : null };
  }
  const registro = async (consulta: string) => (await pedir('GET', `auditoria?${consulta}`)).datos.items as any[];
  /** Historial de un registro, en orden cronológico (lo que abre el botón del ojo). */
  const historial = async (entidad: string, id: string) =>
    (await pedir('GET', `auditoria/registro/${entidad}/${id}`)).datos as { datos: any; eventos: any[] };
  const delActor = () => prisma.auditoria.findMany({ where: { usuarioId: { in: [ids.admin, ids.especialista] } } });

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      imports: [PrismaModule, AuditoriaModule],
      controllers: [PacientesController, UsuariosController, AuthController, HceController],
      providers: [
        PacientesService, UsuariosService, HcePatientGuard,
        { provide: NotificacionesGateway, useValue: { desconectarSesionesAnteriores: jest.fn() } },
        { provide: AuthService, useValue: { changePassword: async () => ({ success: true }) } },
        { provide: HceService, useFactory: (cliente: PrismaService) => new HceService(cliente, {} as never, {} as never), inject: [PrismaService] },
        { provide: HceConfigService, useValue: {} },
        { provide: HceTemplatesService, useValue: {} },
      ],
    }).overrideGuard(JwtAuthGuard).useValue({ canActivate: (context: ExecutionContext) => {
      context.switchToHttp().getRequest().user = usuario;
      return true;
    } }).compile();
    app = modulo.createNestApplication({ logger: false });
    app.useGlobalPipes(crearValidacionGlobal());
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
    prisma = modulo.get(PrismaService);

    ids.admin = (await prisma.usuario.create({ data: { email: `${marca}-admin@example.test`, passwordHash: 'x', rol: 'ADMISION_PRINCIPAL', nombres: 'Administradora', apellidos: marca } })).id;
    await prisma.especialidad.create({ data: { nombre: marca } });
    await prisma.sede.create({ data: { nombre: marca } });
    const cuenta = await prisma.usuario.create({
      data: {
        email: `${marca}-esp@example.test`, passwordHash: 'x', rol: 'ESPECIALISTA',
        especialista: { create: {
          nombres: 'Especialista', apellidos: marca, tipoIdentificacion: 'PASAPORTE', numeroIdentificacion: `E-${marca}`,
          genero: 'OTRO', especialidad: marca, tituloProfesional: 'Médico', emailInstitucional: `${marca}-inst@example.test`,
          telefono: '0999999999', direccion: 'Ficticia', sede: marca,
        } },
      },
      include: { especialista: true },
    });
    ids.especialista = cuenta.id;
    ids.ficha = cuenta.especialista!.id;
    ids.paciente = (await prisma.paciente.create({ data: {
      nombres: 'Paciente', apellidos: marca, tipoIdentificacion: 'PASAPORTE', numeroIdentificacion: `P-${marca}`,
      genero: 'OTRO', fechaNacimiento: new Date('1990-01-01'), estadoCivil: 'SOLTERO', telefono: '0999999999',
      direccion: 'Calle anterior', provincia: 'Manabí', canton: 'Manta', zona: 'URBANA', grupoSanguineo: 'O_POSITIVO', tipoSeguro: 'PARTICULAR',
      emergenciaNombre: 'Contacto', emergenciaTelefono: '0999999999', emergenciaParentesco: 'Otro',
    } })).id;
    // El especialista solo accede a la historia de pacientes con cita asignada.
    await prisma.cita.create({ data: {
      pacienteId: ids.paciente, especialistaId: ids.ficha, fecha: new Date('2091-03-05'), horaInicio: '08:00', horaFin: '08:30',
      duracionMinutos: 30, especialidad: marca, lugar: 'Consultorio', motivo: 'Control',
    } });
    ids.consulta = (await prisma.consultaHCE.create({ data: {
      pacienteId: ids.paciente, especialistaId: ids.ficha, enfermedadActual: 'Dolor de cabeza desde ayer',
    } })).id;
  });

  afterAll(async () => {
    try {
      await prisma.auditoria.deleteMany({ where: { usuarioId: { in: [ids.admin, ids.especialista] } } });
      await prisma.consultaVersion.deleteMany({ where: { consultaId: ids.consulta } });
      await prisma.consultaHCE.deleteMany({ where: { id: ids.consulta } });
      await prisma.alergia.deleteMany({ where: { pacienteId: ids.paciente } });
      await prisma.antecedente.deleteMany({ where: { pacienteId: ids.paciente } });
      await prisma.cita.deleteMany({ where: { pacienteId: ids.paciente } });
      await prisma.paciente.deleteMany({ where: { id: ids.paciente } });
      await prisma.especialista.deleteMany({ where: { id: ids.ficha } });
      await prisma.usuario.deleteMany({ where: { id: { in: [ids.admin, ids.especialista] } } });
      await prisma.especialidad.deleteMany({ where: { nombre: marca } });
      await prisma.sede.deleteMany({ where: { nombre: marca } });
    } finally {
      await app.close();
    }
  });

  it('anota el antes y después de un paciente en un solo registro', async () => {
    comoAdmin();
    expect((await pedir('PATCH', `pacientes/${ids.paciente}`, { direccion: 'Calle nueva' })).estado).toBe(200);

    const { eventos: items, datos } = await historial('Paciente', ids.paciente);
    expect(datos).toMatchObject({ direccion: 'Calle nueva' });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      accion: 'ACTUALIZAR_PACIENTE', antes: { direccion: 'Calle anterior' }, despues: { direccion: 'Calle nueva' },
      quien: { nombre: `Administradora ${marca}`, correo: `${marca}-admin@example.test`, rol: 'ADMIN' },
      sobre: [{ tipo: 'Paciente', nombre: `Paciente ${marca} (P-${marca})` }],
    });
    expect(Number.isNaN(Date.parse(items[0].fecha))).toBe(false);
  });

  it('registra la enfermedad actual y las alergias con su antes y después', async () => {
    comoEspecialista();
    expect((await pedir('PATCH', `hce/consulta/${ids.consulta}`, { enfermedadActual: 'Cefalea intensa hace dos días' })).estado).toBe(200);
    const alergia = await pedir('POST', `hce/paciente/${ids.paciente}/alergias`, { tipo: 'MEDICAMENTO', descripcion: 'Penicilina', gravedad: 'SEVERA' });
    expect(alergia.estado).toBe(201);
    expect((await pedir('DELETE', `hce/alergia/${alergia.datos.id}`)).estado).toBe(200);

    comoAdmin();
    const consulta = (await historial('ConsultaHCE', ids.consulta)).eventos.find((evento) => evento.accion === 'ACTUALIZAR_CONSULTA');
    expect(consulta).toMatchObject({
      accion: 'ACTUALIZAR_CONSULTA',
      antes: { enfermedadActual: 'Dolor de cabeza desde ayer' },
      despues: { enfermedadActual: 'Cefalea intensa hace dos días' },
      quien: { correo: `${marca}-esp@example.test`, rol: 'ESPECIALISTA' },
    });
    expect(consulta.sobre.map((sujeto: any) => sujeto.tipo)).toEqual(['Paciente']);
    const [creada, eliminada] = (await historial('Alergia', alergia.datos.id)).eventos;
    expect(creada).toMatchObject({ accion: 'REGISTRAR_ALERGIA', despues: { descripcion: 'Penicilina', gravedad: 'SEVERA' } });
    expect(eliminada).toMatchObject({ accion: 'ELIMINAR_ALERGIA', antes: { descripcion: 'Penicilina' } });
  });

  it('muestra quién cambió la contraseña del especialista, sin guardar ninguna', async () => {
    comoAdmin();
    expect((await pedir('POST', `usuarios/${ids.especialista}/reset-password`, { password: 'Restablecida-9x!' })).estado).toBe(201);
    comoEspecialista();
    expect((await pedir('PATCH', 'auth/change-password', { currentPassword: 'Restablecida-9x!', newPassword: 'Propia-secreta-7y!' })).estado).toBe(200);

    comoAdmin();
    const items = await registro(`personaId=${ids.especialista}`);
    expect(items.map((item) => item.accion)).toEqual(expect.arrayContaining(['RESTABLECER_PASSWORD', 'CAMBIAR_CONTRASENA']));
    expect(items.find((item) => item.accion === 'RESTABLECER_PASSWORD').quien.correo).toBe(`${marca}-admin@example.test`);
    const guardado = JSON.stringify(await delActor());
    expect(guardado).not.toMatch(/Restablecida-9x|Propia-secreta|passwordHash|\$2[aby]\$/);
  });

  it('filtra por persona afectada, por quién actuó, por acción y por día de Ecuador', async () => {
    comoAdmin();
    const hoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guayaquil' }).format(new Date());
    const porPaciente = await registro(`afectado=${encodeURIComponent(`P-${marca}`)}&desde=${hoy}&hasta=${hoy}`);
    expect(porPaciente.map((item) => item.accion)).toEqual(expect.arrayContaining(['ACTUALIZAR_PACIENTE', 'ACTUALIZAR_CONSULTA', 'REGISTRAR_ALERGIA']));
    expect(porPaciente.map((item) => item.accion)).not.toContain('RESTABLECER_PASSWORD');

    const porAutor = await registro(`quien=${encodeURIComponent(`${marca}-esp@`)}&accion=REGISTRAR_ALERGIA`);
    expect(porAutor).toHaveLength(1);
    expect(await registro(`afectado=no-existe-${marca}`)).toEqual([]);
    expect(await registro(`afectado=${encodeURIComponent(`P-${marca}`)}&hasta=2000-01-01`)).toEqual([]);
  });

  it('oculta el contenido clínico a Admisión y niega el registro al especialista', async () => {
    comoAdmision();
    const items = await registro(`afectado=${encodeURIComponent(`P-${marca}`)}`);
    const consulta = items.find((item) => item.accion === 'ACTUALIZAR_CONSULTA');
    expect(consulta).toMatchObject({ restringido: true, antes: null, despues: null, detalle: null, motivo: null });
    expect(consulta.quien.correo).toBe(`${marca}-esp@example.test`);
    expect(JSON.stringify(items)).not.toMatch(/Penicilina|Cefalea/);
    expect(items.find((item) => item.accion === 'ACTUALIZAR_PACIENTE').despues).toEqual({ direccion: 'Calle nueva' });

    comoEspecialista();
    expect((await pedir('GET', 'auditoria')).estado).toBe(403);
    expect((await pedir('GET', `auditoria/registro/ConsultaHCE/${ids.consulta}`)).estado).toBe(403);
    expect((await pedir('GET', 'auditoria/acciones')).estado).toBe(403);
  });
});
