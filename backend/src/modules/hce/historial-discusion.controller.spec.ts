import type { PrismaService } from '../../common/prisma.service';
import { HistorialDiscusionController } from './historial-discusion.controller';

describe('HistorialDiscusionController', () => {
  it('restringe las discusiones del especialista a sus propias consultas', async () => {
    const fecha = new Date('2026-12-01T15:00:00Z');
    const consulta = { createdAt: fecha, especialista: { especialidad: 'Laboratorio' } };
    const findMany = jest.fn().mockResolvedValue([
      { consultaId: 'consulta-1', discusionGeneral: ' Nota clínica ', consulta },
      { consultaId: 'consulta-2', discusionGeneral: '  ', consulta },
    ]);
    const prisma = { discusionDiagnostica: { findMany } } as unknown as PrismaService;
    const controller = new HistorialDiscusionController(prisma);

    await expect(controller.consultar('paciente', 'autor', 'ESPECIALISTA')).resolves.toEqual([
      { consultaId: 'consulta-1', texto: 'Nota clínica', fecha, especialidad: 'Laboratorio' },
    ]);
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { consulta: { pacienteId: 'paciente', especialista: { usuarioId: 'autor' } }, discusionGeneral: { not: null } },
    }));
  });
});
