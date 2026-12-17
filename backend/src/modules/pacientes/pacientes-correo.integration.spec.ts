import { randomUUID } from 'node:crypto';
import { crearValidacionGlobal } from '../../common/pipes/validacion-global';
import { PrismaService } from '../../common/prisma.service';
import { AuditoriaService } from '../auditoria/auditoria.service';
import { CreatePacienteDto, UpdatePacienteDto } from './dto/create-paciente.dto';
import { PacientesService } from './pacientes.service';

const pipe = crearValidacionGlobal();
const validar = <T>(metatype: new () => T, cuerpo: unknown) =>
  pipe.transform(cuerpo, { type: 'body', metatype }) as Promise<T>;

describe('correo del paciente', () => {
  const prisma = new PrismaService();
  const servicio = new PacientesService(prisma, new AuditoriaService(prisma));
  const identificacion = `CORREO${randomUUID().slice(0, 8).toUpperCase()}`;
  const base = {
    primerNombre: 'Prueba', primerApellido: 'Correo', nombres: 'Prueba', apellidos: 'Correo',
    tipoIdentificacion: 'PASAPORTE', numeroIdentificacion: identificacion, genero: 'FEMENINO', fechaNacimiento: '2000-01-01',
    estadoCivil: 'SOLTERO', telefono: '0900000001', direccion: 'Dirección de prueba', provincia: 'MANABÍ', canton: 'MANTA',
    zona: 'URBANA', grupoSanguineo: 'DESCONOCIDO', tipoSeguro: 'PARTICULAR',
    emergenciaNombre: 'Contacto', emergenciaTelefono: '0900000002', emergenciaParentesco: 'Madre',
  };
  let id = '';

  afterAll(async () => {
    try {
      await prisma.auditoria.deleteMany({ where: { entidadId: id } });
      await prisma.paciente.deleteMany({ where: { numeroIdentificacion: identificacion } });
    } finally {
      await prisma.$disconnect();
    }
  });

  it('guarda el correo en minúsculas y sin espacios, y acepta un paciente sin correo', async () => {
    const usuario = await prisma.usuario.create({ data: { email: `${identificacion.toLowerCase()}@test.local`, passwordHash: 'x', rol: 'ADMIN' } });
    try {
      const sin = await servicio.create(await validar(CreatePacienteDto, base), usuario.id);
      id = sin.id;
      expect(sin.email).toBeNull();

      const actualizado = await servicio.update(id, await validar(UpdatePacienteDto, { email: '  Paciente.Prueba@Example.TEST ' }), usuario.id);
      expect(actualizado.email).toBe('paciente.prueba@example.test');
      expect((await servicio.findOne(id)).email).toBe('paciente.prueba@example.test');

      const borrado = await servicio.update(id, await validar(UpdatePacienteDto, { email: '' }), usuario.id);
      expect(borrado.email).toBeNull();
    } finally {
      await prisma.auditoria.deleteMany({ where: { usuarioId: usuario.id } });
      await prisma.paciente.deleteMany({ where: { numeroIdentificacion: identificacion } });
      await prisma.usuario.delete({ where: { id: usuario.id } });
    }
  });

  it('rechaza un correo con formato inválido al crear y al actualizar', async () => {
    await expect(validar(CreatePacienteDto, { ...base, email: 'sin-arroba' })).rejects.toThrow();
    await expect(validar(UpdatePacienteDto, { email: 'otro@' })).rejects.toThrow();
    await expect(validar(CreatePacienteDto, { ...base, email: 'correcto@example.test' })).resolves.toMatchObject({ email: 'correcto@example.test' });
  });
});
