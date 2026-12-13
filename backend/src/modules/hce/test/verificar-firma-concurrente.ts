import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../../../common/prisma.service';
import { HceCierreService } from '../hce-cierre.service';
import { cargarDocumentoFirmado, CIERRE_HC } from '../hce-documento-firmado';
import type { HceService } from '../hce.service';

export async function verificarFirmaConcurrente(
  prisma: PrismaService, service: HceService, pacienteId: string, especialista: { id: string; usuarioId: string },
) {
  const consulta = await prisma.consultaHCE.create({
    data: {
      pacienteId,
      especialistaId: especialista.id,
      motivoConsulta: 'Control concurrente',
      enfermedadActual: 'Síntomas de seguimiento',
      tipoConsulta: 'Control',
      condicionConsulta: 'Subsecuente',
      formaConsulta: 'Presencial',
      tipoAtencion: 'Consulta externa',
    },
  });
  const diagnostico = await service.addDiagnostico(consulta.id, {
    codigo: 'Z00', descripcion: 'Diagnóstico de prueba', estado: 'PRESUNTIVO',
  }, especialista.usuarioId, 'ESPECIALISTA');
  await expect(new HceCierreService(prisma).cerrar({
    consultaId: consulta.id, usuarioId: especialista.usuarioId, version: consulta.updatedAt,
  })).rejects.toBeInstanceOf(ConflictException);

  const pdf = jest.spyOn(service as any, 'generateConsultaPdf').mockResolvedValue('uploads/hce/concurrente.pdf');
  try {
    const resultados = await Promise.allSettled([
      service.firmarConsulta(consulta.id, 'secreta', especialista.usuarioId),
      service.firmarConsulta(consulta.id, 'secreta', especialista.usuarioId),
    ]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(resultados.find((r) => r.status === 'rejected')).toMatchObject({ reason: expect.any(ConflictException) });
    expect(await prisma.firma.count({ where: { consultaId: consulta.id, tipo: CIERRE_HC } })).toBe(1);
  } finally {
    pdf.mockRestore();
  }

  await expect(service.confirmarDiagnostico(diagnostico.id, especialista.usuarioId, 'ESPECIALISTA')).rejects.toThrow(ConflictException);
  await expect(service.saveExamenMental(consulta.id, { descripcionGeneral: 'No se debe guardar' })).rejects.toThrow(ConflictException);

  const original = await prisma.paciente.findUniqueOrThrow({ where: { id: pacienteId }, select: { telefono: true } });
  await prisma.paciente.update({ where: { id: pacienteId }, data: { telefono: '0899999999' } });
  try {
    const documento = await cargarDocumentoFirmado(prisma, consulta.id, CIERRE_HC);
    expect(documento.paciente.telefono).toBe(original.telefono);
    expect(documento.diagnosticos).toContainEqual(expect.objectContaining({ id: diagnostico.id, estado: 'PRESUNTIVO' }));
  } finally {
    await prisma.paciente.update({ where: { id: pacienteId }, data: original });
  }
}
