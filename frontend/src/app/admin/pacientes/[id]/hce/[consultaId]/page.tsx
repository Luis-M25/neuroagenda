import { DetalleConsultaPage } from '@/app/admin/hce/components/DetalleConsultaPage';

export default async function HcePacienteConsultaPage({
  params,
}: {
  params: Promise<{ id: string; consultaId: string }>;
}) {
  const { id, consultaId } = await params;
  return <DetalleConsultaPage pacienteId={id} consultaId={consultaId} />;
}
