import { DetalleConsultaPage } from '@/app/admin/hce/components/DetalleConsultaPage';
import { ROUTES } from '@/lib/routes';

export default async function ConsultaDelPacientePage({
  params,
}: {
  params: Promise<{ pacienteId: string; consultaId: string }>;
}) {
  const { pacienteId, consultaId } = await params;
  return (
    <DetalleConsultaPage pacienteId={pacienteId} consultaId={consultaId}
      volverA={`${ROUTES.especialista.hce}/${encodeURIComponent(pacienteId)}`} />
  );
}
