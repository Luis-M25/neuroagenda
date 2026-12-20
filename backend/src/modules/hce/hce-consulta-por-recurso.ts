import type { PrismaService } from '../../common/prisma.service';

export function consultaPorRecurso(prisma: PrismaService, ruta: string, id: string) {
  const query = { where: { id }, select: { consultaId: true } } as const;
  switch (ruta.split('/')[0]) {
    case 'prescripcion': return prisma.prescripcion.findUnique(query);
    case 'pedido': return prisma.pedidoExamen.findUnique(query);
    case 'indicacion': return prisma.indicacion.findUnique(query);
    case 'consentimiento': return prisma.consentimiento.findUnique(query);
    case 'plan-tratamiento': return prisma.planTratamientoNeuropsi.findUnique(query);
    case 'receta': return prisma.receta.findUnique(query);
    case 'certificado-medico': return prisma.certificadoMedico.findUnique(query);
    default: return undefined;
  }
}
