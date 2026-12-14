const { randomUUID } = require('node:crypto');
const { rm } = require('node:fs/promises');
const path = require('node:path');
const { PrismaClient } = require('@prisma/client');
const { hash } = require('bcryptjs');
const { assertTestDatabaseUrl } = require('./assert-test-db.js');

async function withMedicamentosFixture(use) {
  const db = new PrismaClient({
    datasourceUrl: assertTestDatabaseUrl(process.env.TEST_DATABASE_URL, process.env.DATABASE_URL),
  });
  const tag = randomUUID();
  const nombreEspecialidad = `Medicina E2E ${tag}`;
  const otraEspecialidad = `Cardiología E2E ${tag}`;
  const nombreMedicamento = `Medicamento ficticio E2E ${tag}`;
  const sede = `Sede E2E ${tag}`;
  const hoyEcuador = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guayaquil' }).format(new Date());
  const password = randomUUID();
  const usuarioIds = [];
  const permisosCreados = [];
  let especialidadId;
  let pacienteId;
  let citaId;
  let consultaId;

  try {
    const especialidad = await db.especialidad.create({ data: { nombre: nombreEspecialidad } });
    especialidadId = especialidad.id;
    await db.especialidadModuloHCE.createMany({
      data: [
        { modulo: 'examen_fisico', momento: 'SIEMPRE' },
        { modulo: 'consulta', momento: 'SIEMPRE' },
        { modulo: 'evaluacion', momento: 'SUBSECUENTE' },
        { modulo: 'historial_enfermedad', momento: 'PRIMERA_VEZ' },
        { modulo: 'prescripcion', momento: 'SIEMPRE' },
        { modulo: 'vacunas', momento: 'SIEMPRE' },
        { modulo: 'examenes', momento: 'SIEMPRE' },
        { modulo: 'ocupacion_escolaridad', momento: 'SIEMPRE' },
        { modulo: 'actividad_funcional', momento: 'SIEMPRE' },
        { modulo: 'signos_vitales', momento: 'SIEMPRE' },
        { modulo: 'observaciones', momento: 'SIEMPRE' },
        { modulo: 'proxima_cita', momento: 'SIEMPRE' },
      ].map((modulo, orden) => ({ ...modulo, especialidad: nombreEspecialidad, habilitado: true, orden })),
    });
    await db.sede.create({ data: { nombre: sede } });
    const passwordHash = await hash(password, 4);
    async function crearUsuario(rol, sufijo = '') {
      const email = `${rol.toLowerCase()}-${tag}${sufijo}@test.local`;
      const user = await db.usuario.create({ data: { email, passwordHash, rol } });
      usuarioIds.push(user.id);
      return user;
    }
    const admision = await crearUsuario('ADMISION');
    for (const clave of ['ver_especialistas', 'ver_pacientes', 'crear_cita']) {
      let permiso = await db.permiso.findUnique({ where: { clave } });
      if (!permiso) {
        permiso = await db.permiso.create({ data: { clave, nombre: clave } });
        permisosCreados.push(permiso.id);
      }
      await db.usuarioPermiso.create({ data: { usuarioId: admision.id, permisoId: permiso.id } });
    }
    const usuario = await crearUsuario('ESPECIALISTA');
    const otroUsuario = await crearUsuario('ESPECIALISTA', '-otro');
    await db.especialidad.create({ data: { nombre: otraEspecialidad } });
    const especialista = await db.especialista.create({
      data: {
        usuarioId: usuario.id, nombres: 'Especialista', apellidos: 'Pruebas',
        tipoIdentificacion: 'CEDULA', numeroIdentificacion: tag, genero: 'FEMENINO',
        tituloProfesional: 'MD', emailInstitucional: usuario.email,
        telefono: '0999999999', direccion: 'Quito', especialidad: nombreEspecialidad, sede,
      },
    });
    const otroEspecialista = await db.especialista.create({
      data: {
        usuarioId: otroUsuario.id, nombres: 'Otro', apellidos: 'Especialista',
        tipoIdentificacion: 'CEDULA', numeroIdentificacion: `${tag}-otro`, genero: 'FEMENINO',
        tituloProfesional: 'MD', emailInstitucional: otroUsuario.email,
        telefono: '0999999999', direccion: 'Quito', especialidad: otraEspecialidad, sede,
      },
    });
    const paciente = await db.paciente.create({
      data: {
        nombres: 'Paciente', apellidos: 'Pruebas', tipoIdentificacion: 'CEDULA', numeroIdentificacion: tag,
        genero: 'FEMENINO', fechaNacimiento: new Date('1990-01-01'), estadoCivil: 'SOLTERA',
        telefono: '0999999998', direccion: 'Quito', provincia: '17', canton: 'Quito', zona: 'URBANA',
        grupoSanguineo: 'O_POSITIVO', tipoSeguro: 'IESS', emergenciaNombre: 'Contacto de prueba',
        emergenciaTelefono: '0999999997', emergenciaParentesco: 'Madre',
      },
    });
    pacienteId = paciente.id;
    await db.consultaHCE.createMany({ data: [
      { pacienteId, especialistaId: especialista.id, enfermedadActual: 'Cuadro previo de prueba', createdAt: new Date('2026-01-01') },
      { pacienteId, especialistaId: otroEspecialista.id, enfermedadActual: 'Otra especialidad de prueba', createdAt: new Date('2026-01-02') },
    ] });
    const cita = await db.cita.create({
      data: {
        pacienteId, especialistaId: especialista.id, fecha: new Date(`${hoyEcuador}T00:00:00-05:00`), horaInicio: '10:00', horaFin: '10:30',
        duracionMinutos: 30, especialidad: nombreEspecialidad, lugar: 'Consultorio de prueba',
        estado: 'EN_ATENCION', motivo: 'Control',
      },
    });
    citaId = cita.id;
    const consulta = await db.consultaHCE.create({
      data: {
        citaId, pacienteId, especialistaId: especialista.id, motivoConsulta: 'Control',
        tipoConsulta: 'Control', condicionConsulta: 'Subsecuente', formaConsulta: 'Presencial',
        tipoAtencion: 'Consulta externa', diagnosticos: { create: { codigoCIE10: 'Z00', descripcion: 'Control de prueba' } },
      },
    });
    consultaId = consulta.id;
    await use({
      admision: { email: admision.email, password }, especialista: { email: usuario.email, password },
      otroEspecialista: { email: otroUsuario.email, password },
      especialidad: nombreEspecialidad, especialidadId, citaId, consultaId, nombreMedicamento,
    });
  } finally {
    try {
      if (consultaId) {
        await db.firma.deleteMany({ where: { consultaId } });
        await db.consultaVersion.deleteMany({ where: { consultaId } });
        const recetas = await db.receta.findMany({ where: { consultaId }, select: { id: true } });
        await db.receta.deleteMany({ where: { consultaId } });
        for (const receta of recetas) {
          await rm(path.join(__dirname, '../uploads/hce', `receta-${receta.id}.pdf`), { force: true });
        }
        await db.diagnostico.deleteMany({ where: { consultaId } });
        await db.signoVital.deleteMany({ where: { consultaId } });
        await db.examenComplementario.deleteMany({ where: { consultaId } });
        await db.consultaHCE.delete({ where: { id: consultaId } });
        await rm(path.join(__dirname, '../uploads/hce', `${consultaId}.pdf`), { force: true });
      }
      if (citaId) await db.cita.delete({ where: { id: citaId } });
      if (pacienteId) {
        await db.consultaHCE.deleteMany({ where: { pacienteId, citaId: null } });
        await db.paciente.delete({ where: { id: pacienteId } });
      }
      await db.medicamentoCatalogo.deleteMany({ where: { medicamento: nombreMedicamento } });
      await db.auditoria.deleteMany({ where: { usuarioId: { in: usuarioIds } } });
      await db.usuario.deleteMany({ where: { id: { in: usuarioIds } } });
      await db.permiso.deleteMany({ where: { id: { in: permisosCreados } } });
      if (especialidadId) {
        await db.especialidadModuloHCE.deleteMany({ where: { especialidad: nombreEspecialidad } });
        await db.especialidad.delete({ where: { id: especialidadId } });
      }
      await db.especialidad.deleteMany({ where: { nombre: otraEspecialidad } });
      await db.sede.deleteMany({ where: { nombre: sede } });
    } finally {
      await db.$disconnect();
    }
  }
}

module.exports = { withMedicamentosFixture };
