import { ForbiddenException, BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PasantesService } from './pasantes.service';
import { UpdatePasanteDto } from './dto/pasante.dto';

const CEDULA_VALIDA = '1710034065';

function crearServicio() {
  const prisma = {
    especialista: { findUnique: jest.fn() },
    pasante: { findUnique: jest.fn(), update: jest.fn((args) => args), create: jest.fn((args) => args) },
  };
  return { prisma, servicio: new PasantesService(prisma as never) };
}

describe('PasantesService', () => {
  it('impide que un especialista edite el pasante de otro especialista', async () => {
    const { prisma, servicio } = crearServicio();
    prisma.pasante.findUnique.mockResolvedValue({ id: 'p1', especialistaId: 'esp-ajeno', tipoIdentificacion: 'CEDULA' });
    prisma.especialista.findUnique.mockResolvedValue({ id: 'esp-propio' });

    await expect(servicio.update('p1', { nombres: 'X' }, 'u1', 'ESPECIALISTA')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(servicio.remove('p1', 'u1', 'ESPECIALISTA')).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.pasante.update).not.toHaveBeenCalled();
  });

  it('permite al especialista editar su propio pasante y solo los campos permitidos', async () => {
    const { prisma, servicio } = crearServicio();
    prisma.pasante.findUnique.mockResolvedValue({ id: 'p1', especialistaId: 'esp-propio', tipoIdentificacion: 'CEDULA' });
    prisma.especialista.findUnique.mockResolvedValue({ id: 'esp-propio' });

    await servicio.update('p1', { nombres: ' Ana ' }, 'u1', 'ESPECIALISTA');

    expect(prisma.pasante.update).toHaveBeenCalledWith({
      where: { id: 'p1' },
      data: { nombres: 'Ana', apellidos: undefined, tipoIdentificacion: undefined, numeroIdentificacion: undefined, activo: undefined },
    });
  });

  it('deja a admisión gestionar pasantes de cualquier especialista', async () => {
    const { prisma, servicio } = crearServicio();
    prisma.pasante.findUnique.mockResolvedValue({ id: 'p1', especialistaId: 'esp-ajeno', tipoIdentificacion: 'CEDULA' });

    await servicio.remove('p1', 'u-admision', 'ADMISION');

    expect(prisma.especialista.findUnique).not.toHaveBeenCalled();
    expect(prisma.pasante.update).toHaveBeenCalledWith({ where: { id: 'p1' }, data: { activo: false } });
  });

  it('valida la cédula al crear y la guarda normalizada', async () => {
    const { prisma, servicio } = crearServicio();
    const datos = { nombres: 'Ana', apellidos: 'Paz', tipoIdentificacion: 'CEDULA', numeroIdentificacion: ` ${CEDULA_VALIDA} ` };

    await servicio.create('esp-1', datos, 'u-admision', 'ADMISION');
    expect(prisma.pasante.create).toHaveBeenCalledWith({ data: expect.objectContaining({ numeroIdentificacion: CEDULA_VALIDA }) });

    await expect(servicio.create('esp-1', { ...datos, numeroIdentificacion: '1234567890' }, 'u-admision', 'ADMISION'))
      .rejects.toBeInstanceOf(BadRequestException);
  });

  it('rechaza campos que no se pueden editar, como el especialista dueño', async () => {
    const dto = plainToInstance(UpdatePasanteDto, { nombres: 'Ana', especialistaId: 'otro' });
    const errores = await validate(dto, { whitelist: true, forbidNonWhitelisted: true });
    expect(errores.map((e) => e.property)).toEqual(['especialistaId']);
  });
});
