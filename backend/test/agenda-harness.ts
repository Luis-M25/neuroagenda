import { randomUUID } from 'node:crypto';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaModule } from '../src/common/prisma.module';
import { AuthModule } from '../src/modules/auth/auth.module';
import { NotificacionesGateway } from '../src/modules/notificaciones/websocket/notificaciones.gateway';
import { UsuariosController } from '../src/modules/usuarios/usuarios.controller';
import { UsuariosService } from '../src/modules/usuarios/usuarios.service';
import { FeriadosController } from '../src/modules/feriados/feriados.controller';
import { FeriadosService } from '../src/modules/feriados/feriados.service';
import { CitaReagendarService } from '../src/modules/citas/services/application/cita-reagendar.service';
import { CitaDomainService } from '../src/modules/citas/services/domain/cita-domain.service';
import { CitaConflictsService } from '../src/modules/citas/services/domain/cita-conflicts.service';
import { PrismaService } from '../src/common/prisma.service';
import { JwtAuthGuard } from '../src/common/guards/jwt-auth.guard';
import { AllExceptionsFilter } from '../src/common/filters/all-exceptions.filter';
import { AuditoriaModule } from '../src/modules/auditoria/auditoria.module';
import { CalendarioController } from '../src/modules/calendario/calendario.controller';
import { CalendarioService } from '../src/modules/calendario/calendario.service';
import { EspecialistasController } from '../src/modules/especialistas/especialistas.controller';
import { EspecialistasService } from '../src/modules/especialistas/especialistas.service';
import { BloqueosGrupalesService } from '../src/modules/especialistas/bloqueos-grupales.service';
import { EstadoEspecialistaService } from '../src/modules/especialistas/estado-especialista.service';

/** Aplicación HTTP y datos ficticios para las pruebas de suspensiones y bloqueos. */
export function entornoAgenda() {
  let app: INestApplication;
  let prisma: PrismaService;
  let base: string;
  const actor = { sub: '', rol: 'ADMIN', permisos: [] as string[] };
  const usuarioIds: string[] = [];
  const especialistaIds: string[] = [];
  const pacienteIds: string[] = [];
  const bloqueoIds: string[] = [];
  // Un año lejano y aleatorio evita chocar con días bloqueados de ejecuciones anteriores.
  const anio = 2100 + Math.floor(Math.random() * 800);
  const especialidad = `Bloqueos ${randomUUID()}`;
  const dia = (d: number) => `${anio}-03-${String(d).padStart(2, '0')}`;

  async function iniciar() {
    const modulo = await Test.createTestingModule({
      imports: [PrismaModule, AuditoriaModule, AuthModule],
      controllers: [EspecialistasController, CalendarioController, FeriadosController, UsuariosController],
      providers: [
        EspecialistasService, BloqueosGrupalesService, EstadoEspecialistaService, CalendarioService,
        FeriadosService, UsuariosService, CitaReagendarService, CitaConflictsService,
        { provide: CitaDomainService, useFactory: (conflicts: CitaConflictsService) => ({ conflicts }), inject: [CitaConflictsService] },
        { provide: NotificacionesGateway, useValue: { desconectarSesionesAnteriores: jest.fn() } },
      ],
    }).overrideGuard(JwtAuthGuard).useValue({
      canActivate: (contexto: any) => {
        contexto.switchToHttp().getRequest().user = actor;
        return true;
      },
    }).compile();
    app = modulo.createNestApplication({ logger: false });
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.listen(0, '127.0.0.1');
    prisma = app.get(PrismaService);
    base = await app.getUrl();
    const admin = await prisma.usuario.create({
      data: { email: `bloqueos-${randomUUID()}@example.test`, passwordHash: 'x', rol: 'ADMIN' },
    });
    actor.sub = admin.id;
    await prisma.especialidad.create({ data: { nombre: especialidad } });
    await prisma.sede.create({ data: { nombre: especialidad } });
    usuarioIds.push(admin.id);
  }

  async function cerrar() {
    if (!app) return;
    try {
      await prisma.bloqueoGrupal.deleteMany({ where: { id: { in: bloqueoIds } } });
      await prisma.diaBloqueado.deleteMany({ where: { fecha: { gte: new Date(`${anio}-01-01`), lt: new Date(`${anio + 1}-01-01`) } } });
      await prisma.feriado.deleteMany({ where: { fecha: { gte: new Date(`${anio}-01-01`), lt: new Date(`${anio + 1}-01-01`) } } });
      await prisma.signoVital.deleteMany({ where: { pacienteId: { in: pacienteIds } } });
      await prisma.consultaHCE.deleteMany({ where: { pacienteId: { in: pacienteIds } } });
      await prisma.cita.updateMany({ where: { especialistaId: { in: especialistaIds } }, data: { citaOrigenId: null, citaReagendadaId: null } });
      await prisma.cita.deleteMany({ where: { especialistaId: { in: especialistaIds } } });
      await prisma.auditoria.deleteMany({ where: { usuarioId: { in: usuarioIds } } });
      await prisma.paciente.deleteMany({ where: { id: { in: pacienteIds } } });
      await prisma.usuario.deleteMany({ where: { id: { in: usuarioIds } } });
      await prisma.especialidad.deleteMany({ where: { nombre: especialidad } });
      await prisma.sede.deleteMany({ where: { nombre: especialidad } });
    } finally {
      await app.close();
    }
  }

  async function pedir(method: string, path: string, body?: object) {
    const respuesta = await fetch(`${base}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const texto = await respuesta.text();
    return { status: respuesta.status, body: texto ? JSON.parse(texto) : null };
  }

  async function crearEspecialista() {
    const sufijo = randomUUID();
    const usuario = await prisma.usuario.create({
      data: {
        email: `esp-${sufijo}@example.test`, passwordHash: 'x', rol: 'ESPECIALISTA',
        especialista: {
          create: {
            nombres: 'Profesional', apellidos: 'Ficticio', tipoIdentificacion: 'PASAPORTE',
            numeroIdentificacion: sufijo, genero: 'OTRO', especialidad,
            emailInstitucional: `inst-${sufijo}@example.test`, telefono: '000', sede: especialidad, tituloProfesional: 'Ficticio', direccion: 'Ficticia',
          },
        },
      },
      include: { especialista: true },
    });
    usuarioIds.push(usuario.id);
    especialistaIds.push(usuario.especialista!.id);
    return { usuarioId: usuario.id, id: usuario.especialista!.id };
  }

  async function crearCita(especialistaId: string, fecha: string, estado = 'PENDIENTE') {
    const sufijo = randomUUID();
    const paciente = await prisma.paciente.create({
      data: {
        nombres: 'Paciente', apellidos: 'Ficticio', tipoIdentificacion: 'PASAPORTE',
        numeroIdentificacion: sufijo, fechaNacimiento: new Date('1990-01-01'), genero: 'OTRO', telefono: '000', estadoCivil: 'SOLTERO',
        direccion: 'Ficticia', provincia: 'Pichincha', canton: 'Quito', zona: 'URBANA', grupoSanguineo: 'O+', tipoSeguro: 'NINGUNO',
        emergenciaNombre: 'Contacto', emergenciaTelefono: '000', emergenciaParentesco: 'OTRO',
      },
    });
    pacienteIds.push(paciente.id);
    return prisma.cita.create({
      data: {
        especialistaId, pacienteId: paciente.id, fecha: new Date(`${fecha}T05:00:00.000Z`),
        horaInicio: '10:00', horaFin: '11:00', duracionMinutos: 60, especialidad, estado, lugar: 'Consultorio', motivo: 'Control',
      },
    });
  }

  const estadoDe = async (id: string) => (await prisma.cita.findUniqueOrThrow({ where: { id } })).estado;
  const especialistaDe = (id: string) => prisma.especialista.findUniqueOrThrow({ where: { id } });
  const bloqueo = (ids: string[], extra: object = {}) => ({
    nombre: `Prueba ${randomUUID()}`, especialistaIds: ids, fechaInicio: dia(10), fechaFin: dia(10), ...extra,
  });

  async function crearBloqueo(cuerpo: object) {
    const respuesta = await pedir('POST', '/especialistas/bloqueo-grupal', cuerpo);
    if (respuesta.body?.id) bloqueoIds.push(respuesta.body.id);
    return respuesta;
  }

  return {
    actor, dia, iniciar, cerrar, pedir, crearEspecialista, crearCita, estadoDe, especialistaDe, bloqueo, crearBloqueo,
    especialidad,
    get app() { return app; },
    get prisma() { return prisma; },
  };
}
