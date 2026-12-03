import type { PrismaService } from '../../../common/prisma.service';
import type { HceService } from '../hce.service';

export async function verificarHistorialEnfermedad(
  prisma: PrismaService,
  servicio: HceService,
  pacienteId: string,
  especialista: { id: string; usuarioId: string },
  admisionId: string,
) {
  const { id } = await prisma.consultaHCE.create({ data: { pacienteId, especialistaId: especialista.id } });
  const guardar = (enfermedadActual: string) => servicio.updateConsulta(id, { enfermedadActual }, especialista.usuarioId, 'ESPECIALISTA');

  expect((await guardar('Nota inicial')).historialEnfermedadActual).toEqual([]);
  await guardar('Nota intermedia');
  const actualizada = await guardar('Nota vigente');
  expect(actualizada.enfermedadActual).toBe('Nota vigente');
  expect(actualizada.historialEnfermedadActual.map((version: { texto: string }) => version.texto)).toEqual(['Nota intermedia', 'Nota inicial']);
  expect((await guardar('Nota vigente')).historialEnfermedadActual).toHaveLength(2);

  const recargada = await servicio.getConsulta(id, especialista.usuarioId, 'ESPECIALISTA');
  expect(recargada.historialEnfermedadActual).toEqual(actualizada.historialEnfermedadActual);
  expect((await servicio.getConsulta(id, admisionId, 'ADMISION')).historialEnfermedadActual).toBeUndefined();
}
