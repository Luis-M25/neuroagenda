import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaService } from '../../common/prisma.service';
import { HceCierreService } from './hce-cierre.service';
import { cargarDocumentoFirmado, CIERRE_HC } from './hce-documento-firmado';
import { HceService } from './hce.service';

jest.setTimeout(30000);

const migracion = readFileSync(
  join(__dirname, '../../../prisma/migrations/20261217140000_examen_fisico_regiones/migration.sql'), 'utf8');

describe('examen físico por regiones en PostgreSQL', () => {
  const prisma = new PrismaService();
  const servicio = new HceService(prisma, {} as never, {} as never);
  const marca = `test-ef-${randomUUID()}`;
  let pacienteId: string;
  let especialistaId: string;
  let usuarioId: string;

  const crearConsulta = (datos: Record<string, unknown> = {}) => prisma.consultaHCE.create({
    data: {
      pacienteId, especialistaId, motivoConsulta: 'Control', tipoConsulta: 'Control', condicionConsulta: 'Subsecuente',
      formaConsulta: 'Presencial', tipoAtencion: 'Consulta externa', enfermedadActual: 'Seguimiento', ...datos,
    },
  });
  const guardar = (id: string, efRegiones: any[], autor = usuarioId) =>
    servicio.updateConsulta(id, { efRegiones }, autor, 'ESPECIALISTA');

  beforeAll(async () => {
    await prisma.especialidad.create({ data: { nombre: marca } });
    await prisma.sede.create({ data: { nombre: marca } });
    usuarioId = (await prisma.usuario.create({ data: { email: `${marca}@test.local`, passwordHash: 'hash', rol: 'ESPECIALISTA' } })).id;
    especialistaId = (await prisma.especialista.create({
      data: {
        usuarioId, nombres: 'Test', apellidos: 'Examen', tipoIdentificacion: 'CEDULA', numeroIdentificacion: marca,
        genero: 'NO_BINARIO', tituloProfesional: 'MD', especialidad: marca, emailInstitucional: `${marca}-e@test.local`,
        telefono: '0999999999', direccion: 'Quito', sede: marca,
      },
    })).id;
    pacienteId = (await prisma.paciente.create({
      data: {
        nombres: 'Paciente', apellidos: 'Examen', tipoIdentificacion: 'CEDULA', numeroIdentificacion: marca,
        genero: 'FEMENINO', fechaNacimiento: new Date('1990-01-01'), estadoCivil: 'SOLTERA', telefono: '0999999998',
        direccion: 'Quito', provincia: '17', canton: 'Quito', zona: 'URBANA', grupoSanguineo: 'O_POSITIVO',
        tipoSeguro: 'IESS', emergenciaNombre: 'Emergencia', emergenciaTelefono: '0999999997', emergenciaParentesco: 'Madre',
      },
    })).id;
  });

  afterAll(async () => {
    try {
      const where = { consulta: { pacienteId } };
      await prisma.firma.deleteMany({ where });
      await prisma.consultaVersion.deleteMany({ where });
      await prisma.consultaHCE.deleteMany({ where: { pacienteId } });
      await prisma.paciente.deleteMany({ where: { id: pacienteId } });
      await prisma.especialista.deleteMany({ where: { id: especialistaId } });
      await prisma.usuario.deleteMany({ where: { id: usuarioId } });
      await prisma.especialidad.deleteMany({ where: { nombre: marca } });
      await prisma.sede.deleteMany({ where: { nombre: marca } });
    } finally {
      await prisma.$disconnect();
    }
  });

  it('la migración traslada lo registrado sin perder observaciones ni inventar calificaciones', async () => {
    const registrada = await crearConsulta({
      efEstadoGeneral: 'NO_EVALUADO', efObsGeneral: 'Paciente «orientado»,\nafebril <37 °C',
      efCardiovascular: 'NORMAL', efObsCardio: 'Ruidos rítmicos',
      efRespiratorio: null, efObsResp: 'Sin ruidos agregados',
      efAbdomen: 'ALTERADO', efNeurologico: 'ALTERADO', efObsNeuro: 'Temblor',
      efExtremidades: 'NORMAL', efPiel: 'DUDOSO', efCabezaCuello: 'NO_EVALUADO', efObsCabeza: '',
      firmada: true,
    });
    const vacia = await crearConsulta({ efAreas: ['Piel'] });

    await prisma.$executeRawUnsafe(migracion.slice(migracion.indexOf('UPDATE "ConsultaHCE"')));

    const trasladada = await prisma.consultaHCE.findUniqueOrThrow({ where: { id: registrada.id } });
    expect(trasladada.efRegiones).toEqual([
      { region: 'General', conPatologia: null, descripcion: 'Paciente «orientado»,\nafebril <37 °C' },
      { region: 'Cardiovascular', conPatologia: false, descripcion: 'Ruidos rítmicos' },
      { region: 'Respiratorio', conPatologia: null, descripcion: 'Sin ruidos agregados' },
      { region: 'Abdomen', conPatologia: true, descripcion: '' },
      { region: 'Nervioso', conPatologia: true, descripcion: 'Temblor' },
      { region: 'Extremidades', conPatologia: false, descripcion: '' },
      { region: 'Piel y anexos', conPatologia: null, descripcion: 'DUDOSO' },
    ]);
    expect(trasladada.efObsCardio).toBe('Ruidos rítmicos');
    expect(trasladada.updatedAt).toEqual(registrada.updatedAt);
    expect((await prisma.consultaHCE.findUniqueOrThrow({ where: { id: vacia.id } })).efRegiones).toEqual([]);
  });

  it('solo el titular guarda, y la firma incluye el examen y lo bloquea', async () => {
    const consulta = await crearConsulta();
    expect(consulta.efRegiones).toEqual([]);
    const filas = [{ region: 'Ojos', conPatologia: true, descripcion: '  Ptosis  ' }];

    await expect(guardar(consulta.id, filas, 'otro-usuario')).rejects.toThrow('titular');
    await guardar(consulta.id, filas);

    const guardada = await prisma.consultaHCE.findUniqueOrThrow({ where: { id: consulta.id } });
    const esperadas = [{ region: 'Ojos', conPatologia: true, descripcion: 'Ptosis' }];
    expect(guardada.efRegiones).toEqual(esperadas);

    await new HceCierreService(prisma).cerrar({ consultaId: consulta.id, usuarioId, version: guardada.updatedAt });

    expect((await cargarDocumentoFirmado(prisma, consulta.id, CIERRE_HC)).efRegiones).toEqual(esperadas);
    await expect(guardar(consulta.id, [])).rejects.toThrow('firmada');
  });
});
