import { randomUUID } from 'node:crypto';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { PrismaService } from '../../common/prisma.service';
import { PacientesService } from './pacientes.service';

describe('Búsqueda de pacientes en PostgreSQL', () => {
  const prisma = new PrismaService();
  const servicio = new PacientesService(prisma, new AuditoriaService(prisma));
  const prefijo = randomUUID();
  const cedula = `${prefijo}-0123456789`;
  const pasaporte = `${prefijo}-EC42Q`;
  const datos = {
    genero: 'FEMENINO', fechaNacimiento: new Date('2000-01-01'), estadoCivil: 'SOLTERO',
    telefono: '0000000000', direccion: 'Prueba', provincia: 'Manabí', canton: 'Manta', zona: 'URBANA',
    grupoSanguineo: 'O+', tipoSeguro: 'PARTICULAR',
    emergenciaNombre: 'Contacto ficticio', emergenciaTelefono: '0000000000', emergenciaParentesco: 'FAMILIAR',
  };

  beforeAll(async () => {
    await prisma.paciente.createMany({ data: [
      { ...datos, id: cedula, tipoIdentificacion: 'CEDULA', numeroIdentificacion: '0123456789', nombres: 'María Elena', apellidos: 'Ponce Mera' },
      { ...datos, id: pasaporte, tipoIdentificacion: 'PASAPORTE', numeroIdentificacion: 'EC42Q', nombres: 'María Elena', apellidos: 'Vera' },
    ] });
  });

  afterAll(async () => {
    try {
      await prisma.paciente.deleteMany({ where: { id: { in: [cedula, pasaporte] } } });
    } finally {
      await prisma.$disconnect();
    }
  });

  it.each([
    ['  PONCE   maría ', cedula],
    ['0123456789', cedula],
    ['ec42q', pasaporte],
    ['42q', pasaporte],
  ])('encuentra %s en la búsqueda general', async (q, id) => {
    expect((await servicio.findAll({ q })).map((p) => p.id)).toEqual([id]);
  });

  it('busca los comodines de SQL como caracteres literales', async () => {
    expect(await servicio.findAll({ q: 'EC_2%' })).toEqual([]);
  });

  it('reconoce el pasaporte exacto aunque se escriba en minúsculas', async () => {
    expect((await servicio.findByIdentificacion('ec42q'))?.id).toBe(pasaporte);
    expect(await servicio.findByIdentificacion('42q')).toBeNull();
  });
});
