import { ConflictException, ForbiddenException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { HceService } from './hce.service';
import { PrismaService } from '../../common/prisma.service';
import { verificarAgenda } from './test/verificar-agenda';
import { verificarHttpHistorial } from './test/verificar-http-historial';
import { verificarModulosFuncionales } from './test/verificar-modulos-funcionales';
import { verificarEvaluacionEspecializada } from './test/verificar-evaluacion-especializada';
import { verificarHistorialEnfermedad } from './test/verificar-historial-enfermedad';
import { verificarExamenTrazabilidad } from './test/verificar-examen-trazabilidad';
jest.setTimeout(30000);
const PREFIJO = 'test-hce-acceso-';
const ESPECIALIDAD = `${PREFIJO}medicina`;
const SEDE = `${PREFIJO}central`;
const CEDULA = `${PREFIJO}0999999999`;
describe('HCE — politica de acceso por rol y vinculo asistencial', () => {
  let prisma: PrismaService;
  let service: HceService;
  let pacienteId: string;
  let consultaId: string;
  let espVinculado: { id: string; usuarioId: string };
  let espSinVinculo: { id: string; usuarioId: string };
  let usuarios: Record<string, string>;

  async function limpiar() {
    const especialistas = await prisma.especialista.findMany({
      where: { numeroIdentificacion: { startsWith: PREFIJO } },
      select: { id: true },
    });
    const espIds = especialistas.map((e) => e.id);

    const consultas = await prisma.consultaHCE.findMany({
      where: {
        OR: [
          { especialistaId: { in: espIds } },
          { paciente: { numeroIdentificacion: { startsWith: PREFIJO } } },
        ],
      },
      select: { id: true },
    });
    const consultaIds = consultas.map((c) => c.id);
    if (consultaIds.length) {
      await prisma.diagnostico.deleteMany({ where: { consultaId: { in: consultaIds } } });
      await prisma.evolucion.deleteMany({ where: { consultaId: { in: consultaIds } } });
      await prisma.signoVital.deleteMany({ where: { consultaId: { in: consultaIds } } });
      await prisma.firma.deleteMany({ where: { consultaId: { in: consultaIds } } });
      await prisma.consultaVersion.deleteMany({ where: { consultaId: { in: consultaIds } } });
      await prisma.consultaHCE.deleteMany({ where: { id: { in: consultaIds } } });
    }

    const pacientes = await prisma.paciente.findMany({
      where: { numeroIdentificacion: { startsWith: PREFIJO } },
      select: { id: true },
    });
    const pacienteIds = pacientes.map((p) => p.id);
    if (pacienteIds.length) {
      await prisma.signoVital.deleteMany({ where: { pacienteId: { in: pacienteIds } } });
      await prisma.vacuna.deleteMany({ where: { pacienteId: { in: pacienteIds } } });
      await prisma.antecedente.deleteMany({ where: { pacienteId: { in: pacienteIds } } });
      await prisma.cita.deleteMany({ where: { pacienteId: { in: pacienteIds } } });
      await prisma.paciente.deleteMany({ where: { id: { in: pacienteIds } } });
    }

    if (espIds.length) {
      await prisma.cita.deleteMany({ where: { especialistaId: { in: espIds } } });
      await prisma.especialista.deleteMany({ where: { id: { in: espIds } } });
    }
    await prisma.usuario.deleteMany({ where: { email: { startsWith: PREFIJO } } });
  }

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();
    usuarios = {};
    await limpiar();

    service = new HceService(prisma, {} as any, {} as any);

    await prisma.especialidad.upsert({
      where: { nombre: ESPECIALIDAD },
      update: {},
      create: { nombre: ESPECIALIDAD },
    });
    await prisma.sede.upsert({
      where: { nombre: SEDE },
      update: {},
      create: { nombre: SEDE },
    });

    const crearUsuario = async (rol: string, passwordHash = 'hash') => {
      const u = await prisma.usuario.create({
        data: {
          email: `${PREFIJO}${rol.toLowerCase()}-${Date.now()}@test.local`,
          passwordHash,
          rol,
        },
      });
      usuarios[rol] = u.id;
      return u;
    };

    const crearEspecialista = async (rolKey: string, numero: string) => {
      const u = await crearUsuario('ESPECIALISTA', bcrypt.hashSync('secreta', 4));
      const esp = await prisma.especialista.create({
        data: {
          usuarioId: u.id,
          nombres: 'Test',
          apellidos: rolKey,
          tipoIdentificacion: 'CEDULA',
          numeroIdentificacion: numero,
          genero: 'NO_BINARIO',
          tituloProfesional: 'MD',
          especialidad: ESPECIALIDAD,
          emailInstitucional: `${PREFIJO}${rolKey}@test.local`,
          telefono: '0999999999',
          direccion: 'Quito',
          sede: SEDE,
        },
      });
      return { id: esp.id, usuarioId: u.id };
    };

    espVinculado = await crearEspecialista('vinculado', `${PREFIJO}1111111111`);
    espSinVinculo = await crearEspecialista('sinvinculo', `${PREFIJO}2222222222`);
    await crearUsuario('ENFERMERO');
    await crearUsuario('ADMISION');
    await crearUsuario('AUDITOR');

    const paciente = await prisma.paciente.create({
      data: {
        nombres: 'Paciente',
        apellidos: 'Acceso',
        tipoIdentificacion: 'CEDULA',
        numeroIdentificacion: CEDULA,
        genero: 'FEMENINO',
        fechaNacimiento: new Date('1990-01-01'),
        estadoCivil: 'SOLTERA',
        telefono: '0999999998',
        direccion: 'Quito',
        provincia: '17',
        canton: 'Quito',
        zona: 'URBANA',
        grupoSanguineo: 'O_POSITIVO',
        tipoSeguro: 'IESS',
        alergias: 'Penicilina',
        emergenciaNombre: 'Emergencia',
        emergenciaTelefono: '0999999997',
        emergenciaParentesco: 'Madre',
      },
    });
    pacienteId = paciente.id;

    const cita = await prisma.cita.create({
      data: {
        especialistaId: espVinculado.id,
        pacienteId,
        fecha: new Date('2026-12-01T00:00:00.000Z'),
        horaInicio: '10:00',
        horaFin: '10:30',
        duracionMinutos: 30,
        especialidad: ESPECIALIDAD,
        lugar: 'Consultorio 1',
        motivo: 'Control',
      },
    });

    const consulta = await prisma.consultaHCE.create({
      data: {
        pacienteId,
        citaId: cita.id,
        especialistaId: espVinculado.id,
        motivoConsulta: 'Control',
        tipoConsulta: 'Control',
        condicionConsulta: 'Subsecuente',
        enfermedadActual: 'Síntomas en seguimiento',
        formaConsulta: 'Presencial',
        tipoAtencion: 'Consulta externa',
      },
    });
    consultaId = consulta.id;

    await prisma.diagnostico.create({
      data: { consultaId, codigoCIE10: 'Z00', descripcion: 'SECRETO_DIAGNOSTICO' },
    });
    await prisma.evolucion.create({
      data: { consultaId, pacienteId, especialistaId: espVinculado.id, nota: 'SECRETO_EVOLUCION' },
    });
    await prisma.signoVital.create({
      data: { pacienteId, consultaId, presionArterial: '120/80' },
    });
    await prisma.vacuna.create({
      data: { pacienteId, nombre: 'Influenza', fecha: new Date('2026-01-01') },
    });
    await prisma.antecedente.create({
      data: { pacienteId, tipo: 'PERSONAL', descripcion: 'SECRETO_ANTECEDENTE' },
    });
  });

  afterAll(async () => {
    await limpiar();
    await prisma.$disconnect();
  });

  it('guarda la evaluación del titular, conserva datos previos y bloquea la escritura tras la firma', () =>
    verificarEvaluacionEspecializada(prisma, consultaId, espVinculado.usuarioId, espSinVinculo.usuarioId));

  it('el especialista con cita asignada ve datos compartidos y sus consultas', async () => {
    const historial = await service.getHistorialPaciente(
      pacienteId, espVinculado.id, espVinculado.usuarioId, 'ESPECIALISTA',
    );
    expect(historial.signosVitales).toHaveLength(1);
    expect(historial.vacunas).toHaveLength(1);
    expect(historial.antecedentes).toHaveLength(1);
    expect(historial.consultasHCE).toHaveLength(1);
    expect(historial.consultasHCE[0].evoluciones[0].nota).toBe('SECRETO_EVOLUCION');
  });

  it('el especialista sin cita asignada recibe Forbidden', async () => {
    await expect(
      service.getHistorialPaciente(pacienteId, espSinVinculo.id, espSinVinculo.usuarioId, 'ESPECIALISTA'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('enfermeria ve signos vitales y vacunas, pero no consultas ni antecedentes', async () => {
    const historial = await service.getHistorialPaciente(
      pacienteId, undefined, usuarios.ENFERMERO, 'ENFERMERO',
    );
    expect(historial.signosVitales).toHaveLength(1);
    expect(historial.vacunas).toHaveLength(1);
    expect(historial.antecedentes).toEqual([]);
    expect(historial.consultasHCE).toEqual([]);
  });

  it('admision recibe solo datos demographicos', async () => {
    const historial = await service.getHistorialPaciente(
      pacienteId, undefined, usuarios.ADMISION, 'ADMISION',
    );
    expect(historial.nombres).toBe('Paciente');
    expect(historial.signosVitales).toEqual([]);
    expect(historial.vacunas).toEqual([]);
    expect(historial.antecedentes).toEqual([]);
    expect(historial.consultasHCE).toEqual([]);
    expect(historial.datosClinicosOcultos).toBe(true);
  });

  it('auditoria ve el historial completo', async () => {
    const historial = await service.getHistorialPaciente(
      pacienteId, undefined, usuarios.AUDITOR, 'AUDITOR',
    );
    expect(historial.antecedentes).toHaveLength(1);
    expect(historial.consultasHCE).toHaveLength(1);
    expect(historial.consultasHCE[0].diagnosticos[0].descripcion).toBe('SECRETO_DIAGNOSTICO');
  });

  it('el detalle de consulta oculta datos clinicos a enfermeria y admision', async () => {
    const enfermeria = await service.getConsulta(consultaId, usuarios.ENFERMERO, 'ENFERMERO');
    expect(enfermeria.signosVitales).toHaveLength(1);
    expect(enfermeria.diagnosticos).toEqual([]);
    expect(enfermeria.evoluciones).toEqual([]);

    const admision = await service.getConsulta(consultaId, usuarios.ADMISION, 'ADMISION');
    expect(admision.diagnosticos).toBeUndefined();
    expect(admision.datosClinicosOcultos).toBe(true);
  });

  it('un especialista sin vinculo no puede abrir ni descargar la consulta', async () => {
    await expect(
      service.getConsulta(consultaId, espSinVinculo.usuarioId, 'ESPECIALISTA'),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.assertPuedeDescargarConsulta(consultaId, espSinVinculo.usuarioId, 'ESPECIALISTA'),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.assertPuedeDescargarConsulta(consultaId, usuarios.ENFERMERO, 'ENFERMERO'),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      service.assertPuedeDescargarConsulta(consultaId, usuarios.AUDITOR, 'AUDITOR'),
    ).resolves.toBeUndefined();
  });

  it('persiste un solo PDF y evento de auditoría al guardar en paralelo, con datos filtrados por rol', () =>
    verificarExamenTrazabilidad(prisma, consultaId, pacienteId, espVinculado.usuarioId));
  it('un fallo del PDF cierra la consulta y marca el PDF pendiente sin duplicar la firma', async () => {
    jest.spyOn(service as any, 'generateConsultaPdf').mockRejectedValueOnce(new Error('PDF fallido'));

    const resultado = await service.firmarConsulta(consultaId, 'secreta', espVinculado.usuarioId);

    expect(resultado.estadoCierre).toBe('CERRADA_PDF_PENDIENTE');
    expect(resultado.pdfPendiente).toBe(true);
    const cerrada = await prisma.consultaHCE.findUnique({ where: { id: consultaId } });
    expect(cerrada?.firmada).toBe(true);
    expect(cerrada?.archivoPdfUrl).toBeNull();
    expect(await prisma.firma.count({ where: { consultaId, tipo: 'CIERRE_HC' } })).toBe(1);
  });

  it('reintentar el PDF no crea otra firma', async () => {
    jest.spyOn(service as any, 'generateConsultaPdf').mockResolvedValue('uploads/hce/reintento.pdf');

    const resultado = await service.regenerarPdfCerrada(consultaId);

    expect(resultado.estadoCierre).toBe('CERRADA');
    expect(await prisma.firma.count({ where: { consultaId, tipo: 'CIERRE_HC' } })).toBe(1);
  });

  it('dos cierres simultaneos producen una sola firma', async () => {
    const consulta = await prisma.consultaHCE.create({
      data: {
        pacienteId,
        especialistaId: espVinculado.id,
        motivoConsulta: 'Control concurrente',
        enfermedadActual: 'Síntomas de seguimiento',
        tipoConsulta: 'Control',
        condicionConsulta: 'Subsecuente',
        formaConsulta: 'Presencial',
        tipoAtencion: 'Consulta externa',
      },
    });
    jest.spyOn(service as any, 'generateConsultaPdf').mockResolvedValue('uploads/hce/concurrente.pdf');

    const resultados = await Promise.allSettled([
      service.firmarConsulta(consulta.id, 'secreta', espVinculado.usuarioId),
      service.firmarConsulta(consulta.id, 'secreta', espVinculado.usuarioId),
    ]);

    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(resultados.filter((r) => r.status === 'rejected')).toHaveLength(1);
    expect((resultados.find((r) => r.status === 'rejected') as PromiseRejectedResult).reason).toBeInstanceOf(ConflictException);
    expect(await prisma.firma.count({ where: { consultaId: consulta.id, tipo: 'CIERRE_HC' } })).toBe(1);
  });

  it('rechaza una edición de la HCE después del cierre', async () => {
    await expect(service.updateConsulta(consultaId, { motivoConsulta: 'No guardar' }, espVinculado.usuarioId, 'ESPECIALISTA'))
      .rejects.toThrow(ConflictException);
  });

  it('revierte la serie completa y admite una sola sucesora en PostgreSQL', async () => {
    await verificarAgenda(prisma, pacienteId, espVinculado, ESPECIALIDAD);
  });

  it('aplica la política de antecedentes desde el controlador HTTP', async () => {
    await verificarHttpHistorial(prisma, service, pacienteId, espVinculado.usuarioId, espSinVinculo.usuarioId, usuarios.ADMISION);
  });

  it('conserva los datos pediátricos, impide editar versiones obsoletas y reutiliza el registro a los 18 años', async () => {
    await verificarModulosFuncionales(prisma, pacienteId, espVinculado.usuarioId);
  });
  it('persiste los textos reemplazados sin exponerlos a Admisión', async () => {
    await verificarHistorialEnfermedad(prisma, service, pacienteId, espVinculado, usuarios.ADMISION);
  });
});
