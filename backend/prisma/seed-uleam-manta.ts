import { crearPrisma } from '../src/common/prisma-adaptador';
import * as bcrypt from 'bcryptjs';

const prisma = crearPrisma();

const SEDE = 'Instituto de Neurociencias Matriz Manta';

const CONSULTORIOS = [
  'Aula',
  'Servicio de Atención Infantil',
  'Servicio de Atención Adulto',
  'Consultorio 1',
  'Consultorio 2',
  'Audiología',
  'Neurología',
  'Psicología Infantil',
  'Optometría',
  'Neuromodulación 1',
  'Neuromodulación 2',
  'Neurofeedback',
  'Evaluación Clínica y Clasificación Diagnóstica',
  'Neurofuncional – Neuromodulación',
];

const ESPECIALIDADES_CUENTAS: Record<string, string[]> = {
  'Neurología': ['michael.castelo@uleam.edu.ec'],
  'Neuropsicología Infantil': ['aime.holguin@uleam.edu.ec', 'saida.villamar@uleam.edu.ec'],
  'Neuropsicología en el Adulto': ['michaelp.jaramillo@uleam.edu.ec'],
  'Psicología Clínica Infantojuvenil': ['paola.intriago@uleam.edu.ec', 'nathaly.lopez@uleam.edu.ec'],
  'Psicología Clínica en el Adulto': ['marcelo.giler@uleam.edu.ec', 'erick.espinel@uleam.edu.ec'],
  'Psiquiatría': ['maria.cantos.cantos@uleam.edu.ec', 'jorge.ortiz@uleam.edu.ec'],
  'Fonoaudiología': ['katiuska.carranza@uleam.edu.ec', 'saskia.mera@uleam.edu.ec'],
  'Audiología': ['judith.anchundia@uleam.edu.ec'],
  'Optometría': ['carlos.rosero@uleam.edu.ec'],
  'Terapia Ocupacional': ['jason.acosta@uleam.edu.ec', 'jorge.chavez@uleam.edu.ec', 'belforth.barcia@uleam.edu.ec'],
  'Fisioterapia': ['kevin.lucas@uleam.edu.ec', 'heberth.alcivar@uleam.edu.ec', 'suanny.murillo@uleam.edu.ec', 'luigi.lopez@uleam.edu.ec'],
  'Estimulación Electrica Transcraneal': ['gabriela.queirolo@uleam.edu.ec'],
  'Estimulación Magnética Transcraneal': ['jesus.zambrano@uleam.edu.ec'],
  'Neurofeedback / Biofeedback': ['viviana.robles@uleam.edu.ec', 'mbelen.cevallos@uleam.edu.ec'],
  'Medicina General': ['ginger.espana@uleam.edu.ec'],
  'Trabajo Social': [],
  'Clasificación': ['yusel.salazar@uleam.edu.ec'],
  'Electroencefalografía': ['gabriela.queirolo@uleam.edu.ec'],
  'Mapeo Cerebral (QEEG)': ['viviana.robles@uleam.edu.ec', 'mbelen.cevallos@uleam.edu.ec'],
};

function capitalizar(texto: string): string {
  return texto ? texto[0].toUpperCase() + texto.slice(1).toLowerCase() : '';
}

function nombreDesdeCorreo(correo: string): { nombres: string; apellidos: string } {
  const local = correo.split('@')[0] || 'especialista';
  const partes = local.split('.').filter(Boolean).map(capitalizar);
  if (partes.length === 1) return { nombres: partes[0], apellidos: 'Uleam' };
  return { nombres: partes[0], apellidos: partes.slice(1).join(' ') };
}

function generarCedulaValida(indice: number): string {
  const base = `1300${String(indice).padStart(5, '0')}`;
  let suma = 0;
  for (let i = 0; i < 9; i += 1) {
    let digito = Number(base[i]);
    if (i % 2 === 0) {
      digito *= 2;
      if (digito > 9) digito -= 9;
    }
    suma += digito;
  }
  const verificador = (10 - (suma % 10)) % 10;
  return `${base}${verificador}`;
}

async function main() {
  const passwordHash = await bcrypt.hash('Practic@s2026', 12);

  await prisma.sede.upsert({
    where: { nombre: SEDE },
    update: { activo: true },
    create: { nombre: SEDE, activo: true },
  });

  for (const nombre of CONSULTORIOS) {
    await prisma.consultorio.upsert({
      where: { nombre_sede: { nombre, sede: SEDE } },
      update: { activo: true },
      create: { nombre, sede: SEDE, activo: true },
    });
  }

  const porCorreo = new Map<string, string[]>();
  for (const [especialidad, correos] of Object.entries(ESPECIALIDADES_CUENTAS)) {
    await prisma.especialidad.upsert({
      where: { nombre: especialidad },
      update: { activo: true },
      create: { nombre: especialidad, activo: true },
    });
    for (const correo of correos) {
      const lista = porCorreo.get(correo) ?? [];
      lista.push(especialidad);
      porCorreo.set(correo, lista);
    }
  }

  let idx = 1;
  for (const [email, especialidades] of porCorreo.entries()) {
    const { nombres, apellidos } = nombreDesdeCorreo(email);
    const usuario = await prisma.usuario.upsert({
      where: { email },
      update: { passwordHash, rol: 'ESPECIALISTA', activo: true },
      create: { email, passwordHash, rol: 'ESPECIALISTA', activo: true },
    });

    const numeroIdentificacion = generarCedulaValida(idx);
    await prisma.especialista.upsert({
      where: { usuarioId: usuario.id },
      update: {
        numeroIdentificacion,
        especialidad: especialidades[0],
        subEspecialidad: especialidades[1] ?? null,
        sede: SEDE,
      },
      create: {
        usuarioId: usuario.id,
        nombres,
        apellidos,
        tipoIdentificacion: 'CEDULA',
        numeroIdentificacion,
        genero: 'NO_ESPECIFICADO',
        especialidad: especialidades[0],
        subEspecialidad: especialidades[1] ?? null,
        tituloProfesional: especialidades[0],
        emailInstitucional: email,
        telefono: '0990000000',
        direccion: 'Manta, Ecuador',
        sede: SEDE,
      },
    });
    idx += 1;
  }

  console.log(`Seed ULEAM Manta listo: ${CONSULTORIOS.length} consultorios, ${Object.keys(ESPECIALIDADES_CUENTAS).length} especialidades, ${porCorreo.size} cuentas.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
