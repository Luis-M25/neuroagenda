import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../../common/prisma.service';
import type { AuditoriaService } from '../auditoria/auditoria.service';
import { CalendarioService } from './calendario.service';

describe('Visibilidad de eventos del calendario', () => {
  const inicio = '2026-12-01';
  const fin = '2026-12-07';
  const especialista = { findUnique: jest.fn() };
  const cita = { findMany: jest.fn() };
  const calendario = new CalendarioService({ especialista, cita } as unknown as PrismaService, {} as AuditoriaService);

  beforeEach(() => {
    jest.resetAllMocks();
    especialista.findUnique.mockResolvedValue({ id: 'propio' });
    cita.findMany.mockResolvedValue([]);
  });

  it('limita al especialista autenticado a su calendario cuando no aplica filtros', async () => {
    await calendario.getEventos(inicio, fin, undefined, 'usuario', 'ESPECIALISTA');
    expect(cita.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ especialistaId: 'propio', estado: { notIn: ['CANCELADA'] } }),
    }));
  });

  it('rechaza filtros ajenos y sesiones sin perfil asociado antes de consultar citas', async () => {
    await expect(calendario.getEventos(inicio, fin, 'otro', 'usuario', 'ESPECIALISTA')).rejects.toBeInstanceOf(ForbiddenException);
    especialista.findUnique.mockResolvedValueOnce(null);
    await expect(calendario.getEventos(inicio, fin, undefined, 'usuario', 'ESPECIALISTA')).rejects.toBeInstanceOf(ForbiddenException);
    expect(cita.findMany).not.toHaveBeenCalled();
  });

  it('mantiene el filtro por profesional para Admisión y omite el teléfono para Portería', async () => {
    cita.findMany.mockResolvedValue([{
      id: 'cita-prueba', fecha: new Date(`${inicio}T05:00:00.000Z`), horaInicio: '09:00', horaFin: '09:30', estado: 'CONFIRMADA',
      especialista: { id: 'propio', nombres: 'Profesional', apellidos: 'Prueba' },
      paciente: { nombres: 'Paciente', apellidos: 'Prueba', telefono: '0000000000' },
    }]);
    const [admision] = await calendario.getEventos(inicio, fin, 'propio', 'admision', 'ADMISION');
    expect(cita.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ especialistaId: 'propio' }),
    }));
    expect(admision).toMatchObject({ start: `${inicio}T09:00:00`, extendedProps: { pacienteTelefono: '0000000000' } });
    const [porteria] = await calendario.getEventos(inicio, fin, undefined, 'portero', 'PORTERO');
    expect(porteria.extendedProps).not.toHaveProperty('pacienteTelefono');
  });
});
