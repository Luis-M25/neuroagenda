import { randomUUID } from 'node:crypto';
import { ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { PrismaService } from '../../common/prisma.service';
import { AuditorController } from '../auditor/auditor.controller';
import { AuditorService } from '../auditor/auditor.service';
import { HceConfigService } from './hce-config.service';
import { HcePatientGuard } from './hce-patient.guard';
import { HceTemplatesService } from './hce-templates.service';
import { HceController } from './hce.controller';
import { HceService } from './hce.service';
import { HistorialDiscusionController } from './historial-discusion.controller';

jest.setTimeout(30000);
const PREFIJO = `test-dx-privado-${randomUUID().slice(0, 8)}-`;
const PRIVADO = 'SECRETO_DIAGNOSTICO_CLINICO';
const COMPARTIDO = 'DISCUSION_COMPARTIDA';

describe('HCE - diagnóstico clínico privado y discusión compartida', () => {
  const prisma = new PrismaService();
  const especialidades = [`${PREFIJO}psicologia`, `${PREFIJO}neurologia`];
  let usuario: { sub: string; rol: string; roles?: string[] };
  let pacienteId: string;
  let consultaId: string;
  let autor: { id: string; usuarioId: string };
  let colega: { id: string; usuarioId: string };
  let ajeno: { id: string; usuarioId: string };
  let url: string;
  let cerrar: () => Promise<void>;

  async function crearEspecialista(clave: string, especialidad: string) {
    const cuenta = await prisma.usuario.create({ data: { email: `${PREFIJO}${clave}@test.local`, passwordHash: 'hash', rol: 'ESPECIALISTA' } });
    const { id } = await prisma.especialista.create({
      data: {
        usuarioId: cuenta.id, nombres: 'Test', apellidos: clave, tipoIdentificacion: 'CEDULA',
        numeroIdentificacion: `${PREFIJO}${clave}`, genero: 'NO_BINARIO', tituloProfesional: 'MD', especialidad,
        emailInstitucional: `${PREFIJO}${clave}-inst@test.local`, telefono: '0999999999', direccion: 'Quito', sede: `${PREFIJO}sede`,
      },
    });
    return { id, usuarioId: cuenta.id };
  }

  const citar = (especialistaId: string, especialidad: string, horaInicio: string) => prisma.cita.create({
    data: {
      pacienteId, especialistaId, fecha: new Date('2026-12-01'), horaInicio, horaFin: horaInicio, duracionMinutos: 30,
      especialidad, lugar: 'Consultorio 1', motivo: 'Control',
    },
  });

  beforeAll(async () => {
    await prisma.$connect();
    await prisma.sede.create({ data: { nombre: `${PREFIJO}sede` } });
    for (const nombre of especialidades) await prisma.especialidad.create({ data: { nombre } });
    autor = await crearEspecialista('autor', especialidades[0]);
    colega = await crearEspecialista('colega', especialidades[1]);
    ajeno = await crearEspecialista('ajeno', especialidades[1]);
    ({ id: pacienteId } = await prisma.paciente.create({
      data: {
        nombres: 'Paciente', apellidos: 'Ficticio', tipoIdentificacion: 'CEDULA', numeroIdentificacion: `${PREFIJO}paciente`,
        genero: 'FEMENINO', fechaNacimiento: new Date('1990-01-01'), estadoCivil: 'SOLTERA', telefono: '0999999999',
        direccion: 'Quito', provincia: '17', canton: 'Quito', zona: 'URBANA', grupoSanguineo: 'O_POSITIVO', tipoSeguro: 'IESS',
        emergenciaNombre: 'Emergencia', emergenciaTelefono: '0999999997', emergenciaParentesco: 'Madre',
      },
    }));
    await citar(autor.id, especialidades[0], '09:00');
    await citar(colega.id, especialidades[1], '10:00');
    ({ id: consultaId } = await prisma.consultaHCE.create({ data: { pacienteId, especialistaId: autor.id } }));
    await prisma.discusionDiagnostica.create({ data: { consultaId, diagnosticoClinico: PRIVADO, discusionGeneral: COMPARTIDO } });
    const copia = `CIE-10: F41 - Ficticio; Discusión diagnóstica: ${PRIVADO}`;
    await prisma.receta.create({ data: { consultaId, pacienteId, especialistaId: autor.id, numeroReceta: 1, diagnostico: copia } });
    await prisma.consultaVersion.create({
      data: { consultaId, usuarioId: autor.usuarioId, version: 1, motivoCambio: 'RECETA_MEDICA:x', snapshot: JSON.stringify({ diagnostico: copia }) },
    });

    const modulo = await Test.createTestingModule({
      controllers: [HceController, HistorialDiscusionController, AuditorController],
      providers: [
        HcePatientGuard,
        { provide: PrismaService, useValue: prisma },
        { provide: HceService, useValue: new HceService(prisma, {} as never, {} as never) },
        { provide: AuditorService, useValue: new AuditorService(prisma, {} as never) },
        { provide: HceConfigService, useValue: {} },
        { provide: HceTemplatesService, useValue: {} },
      ],
    }).overrideGuard(JwtAuthGuard).useValue({ canActivate: (context: ExecutionContext) => {
      context.switchToHttp().getRequest().user = usuario;
      return true;
    } }).compile();
    const app = modulo.createNestApplication({ logger: false });
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
    cerrar = () => app.close();
  });

  afterAll(async () => {
    await cerrar?.();
    await prisma.consultaVersion.deleteMany({ where: { consultaId } });
    await prisma.receta.deleteMany({ where: { consultaId } });
    await prisma.consultaHCE.deleteMany({ where: { pacienteId } });
    await prisma.cita.deleteMany({ where: { pacienteId } });
    await prisma.paciente.deleteMany({ where: { id: pacienteId } });
    await prisma.especialista.deleteMany({ where: { numeroIdentificacion: { startsWith: PREFIJO } } });
    await prisma.usuario.deleteMany({ where: { email: { startsWith: PREFIJO } } });
    await prisma.especialidad.deleteMany({ where: { nombre: { in: especialidades } } });
    await prisma.sede.deleteMany({ where: { nombre: `${PREFIJO}sede` } });
    await prisma.$disconnect();
  });

  async function pedir(ruta: string) {
    const respuesta = await fetch(`${url}${ruta}`);
    return { estado: respuesta.status, cuerpo: await respuesta.text() };
  }

  const vistasDeConsulta = () => [
    `/hce/consulta/${consultaId}`,
    `/hce/consulta/${consultaId}/discusion-diagnostica`,
    `/hce/paciente/${pacienteId}/historial`,
    `/hce/especialista/${autor.id}/modulo/diagnosticos`,
  ];
  const vistasDeReceta = () => [
    `/hce/consulta/${consultaId}/recetas`,
    `/hce/paciente/${pacienteId}/recetas`,
    `/hce/paciente/${pacienteId}/historial-clinico`,
    '/hce/recetas?limit=100',
  ];

  it('el autor lee su diagnóstico clínico', async () => {
    usuario = { sub: autor.usuarioId, rol: 'ESPECIALISTA' };
    for (const ruta of vistasDeConsulta()) {
      const { estado, cuerpo } = await pedir(ruta);
      expect([ruta, estado, cuerpo.includes(PRIVADO)]).toEqual([ruta, 200, true]);
    }
  });

  it('otro especialista que atiende al paciente lee la discusión y nunca el diagnóstico clínico', async () => {
    usuario = { sub: colega.usuarioId, rol: 'ESPECIALISTA' };
    const compartida = await pedir(`/hce/paciente/${pacienteId}/discusiones-diagnosticas`);
    expect(compartida.estado).toBe(200);
    expect(compartida.cuerpo).toContain(COMPARTIDO);
    for (const ruta of [...vistasDeConsulta(), ...vistasDeReceta(), `/hce/paciente/${pacienteId}/discusiones-diagnosticas`]) {
      expect([ruta, (await pedir(ruta)).cuerpo.includes(PRIVADO)]).toEqual([ruta, false]);
    }
  });

  it('un especialista sin cita con el paciente no lee la discusión', async () => {
    usuario = { sub: ajeno.usuarioId, rol: 'ESPECIALISTA' };
    expect((await pedir(`/hce/paciente/${pacienteId}/discusiones-diagnosticas`)).estado).toBe(403);
  });

  it.each(['ADMIN', 'ADMISION_PRINCIPAL'])('%s lee el diagnóstico clínico', async (rol) => {
    usuario = { sub: autor.usuarioId, rol, roles: [rol] };
    for (const ruta of vistasDeConsulta()) {
      expect([ruta, (await pedir(ruta)).cuerpo.includes(PRIVADO)]).toEqual([ruta, true]);
    }
  });

  it.each(['AUDITOR', 'ADMISION', 'ENFERMERO'])('%s no recibe el diagnóstico clínico por ninguna vía', async (rol) => {
    usuario = { sub: autor.usuarioId, rol };
    for (const ruta of [...vistasDeConsulta(), ...vistasDeReceta(), `/hce/admin/consulta/${consultaId}`]) {
      expect([ruta, (await pedir(ruta)).cuerpo.includes(PRIVADO)]).toEqual([ruta, false]);
    }
    if (rol !== 'AUDITOR') {
      expect((await pedir(`/hce/especialista/${autor.id}/modulo/diagnosticos`)).cuerpo).not.toContain(COMPARTIDO);
    }
  });

  it('la revisión de auditoría no muestra la copia guardada en recetas anteriores', async () => {
    usuario = { sub: autor.usuarioId, rol: 'AUDITOR' };
    const { estado, cuerpo } = await pedir(`/auditor/hce/${consultaId}`);
    expect(estado).toBe(200);
    expect(cuerpo).toContain('CIE-10: F41');
    expect(cuerpo).not.toContain(PRIVADO);
  });
});
