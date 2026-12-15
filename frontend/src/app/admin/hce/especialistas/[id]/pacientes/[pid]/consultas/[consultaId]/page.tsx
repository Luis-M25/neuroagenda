import { DetalleConsultaPage } from '@/app/admin/hce/components/DetalleConsultaPage';

type RouteParams = {
  id: string;
  pid: string;
  consultaId: string;
};

export default async function HceConsultaPage({
  params,
}: {
  params: Promise<RouteParams>;
}) {
  const { id, pid, consultaId } = await params;

  return (
    <DetalleConsultaPage
      especialistaId={id}
      pacienteId={pid}
      consultaId={consultaId}
    />
  );
}
