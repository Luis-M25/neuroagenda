import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma.service';
import { EvaluacionEspecializadaController } from '../evaluacion-especializada.controller';

export async function verificarEvaluacionEspecializada(
  prisma: PrismaService, consultaId: string, titularId: string, otroEspecialistaId: string,
) {
  const controller = new EvaluacionEspecializadaController(prisma);
  const titular = { sub: titularId, rol: 'ESPECIALISTA' };
  const otro = { sub: otroEspecialistaId, rol: 'ESPECIALISTA' };
  const { pacienteId, citaId, especialista } = await prisma.consultaHCE.findUniqueOrThrow({
    where: { id: consultaId }, select: { pacienteId: true, citaId: true, especialista: { select: { especialidad: true } } },
  });
  await prisma.historiaFamiliar.create({ data: { consultaId, trasfondoCultural: 'Dato previo' } });

  await expect(controller.consultar(consultaId, otro)).rejects.toThrow(ForbiddenException);
  await expect(controller.guardar(consultaId, { apgar: '8/9' }, otro)).rejects.toThrow(ForbiddenException);
  await expect(controller.guardar(consultaId, { id: 'no permitido' }, titular)).rejects.toThrow(BadRequestException);
  await expect(controller.guardar(consultaId, { perdidaVisualAuditiva: 'Cambiar nota anterior' }, titular))
    .rejects.toThrow(/solo lectura/);
  await expect(controller.guardar(consultaId, { historialPerdidaVisualAuditiva: 'Cambiar nota familiar' }, titular))
    .rejects.toThrow(/solo lectura/);

  await Promise.all([
    controller.guardar(consultaId, { apgar: ' 8/9 ', estructuraDinamicaFamiliar: 'Dato familiar' }, titular),
    controller.guardar(consultaId, { escuelas: 'Escuela ficticia' }, titular),
  ]);
  const datos = {
    apgar: '8/9', escuelas: 'Escuela ficticia', estructuraDinamicaFamiliar: 'Dato familiar', trasfondoCultural: 'Dato previo',
  };
  await expect(controller.consultar(consultaId, titular)).resolves.toMatchObject({ datos });
  const perinatal = await controller.consultar(consultaId, titular, 'evaluacion_especializada_perinatal');
  expect(perinatal.bloques.map(({ modulo }) => modulo)).toEqual(['evaluacion_especializada_perinatal']);
  expect(perinatal.datos).toEqual({ apgar: '8/9' });
  await expect(prisma.historiaFamiliar.findUnique({ where: { consultaId } }))
    .resolves.toMatchObject({ estructuraDinamicaFamiliar: 'Dato familiar' });
  await expect(controller.visualizar(pacienteId, titular)).resolves.toMatchObject({ firmados: [] });
  await expect(controller.visualizar(pacienteId, otro)).rejects.toThrow(ForbiddenException);

  if (citaId) {
    const cita = await prisma.cita.update({ where: { id: citaId }, data: { estado: 'ATENDIDA' }, select: { id: true } });
    try {
      await expect(controller.guardar(consultaId, { apgar: '10' }, titular)).rejects.toThrow(/cerrada/);
      await expect(controller.visualizar(pacienteId, titular)).resolves.toMatchObject({ firmados: [] });
    } finally {
      await prisma.cita.update({ where: { id: cita.id }, data: { estado: 'PENDIENTE' } });
    }
  }

  await prisma.consultaHCE.update({ where: { id: consultaId }, data: { firmada: true } });
  try {
    await expect(controller.guardar(consultaId, { apgar: '10' }, titular)).rejects.toThrow(ConflictException);
    await expect(controller.consultar(consultaId, titular)).resolves.toMatchObject({ datos });
    await expect(controller.visualizar(pacienteId, titular)).resolves.toMatchObject({
      firmados: [{ id: consultaId, especialidad: especialista.especialidad, datos }],
    });
  } finally {
    await prisma.consultaHCE.update({ where: { id: consultaId }, data: { firmada: false } });
  }
}
