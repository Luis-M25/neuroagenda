import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { reportesApi } from '@/lib/api/reportes.api';
import type { AnaliticaDiagnosticos, FilaDiagnostico, FiltrosAnalitica } from '@/types/diagnosticos-analitica';
import type { PacientesPorDiagnosticoReporte } from '@/types/reportes';
import { numero, secundario, sistemaLabel } from './analitica.utils';
import { ReportPagination } from './ReportPagination';
import { formatearNombrePropio } from '@/lib/nombres-persona';

function PanelLateral({ titulo, onClose, children }: { titulo: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialogo = ref.current;
    const previo = document.activeElement;
    if (!dialogo?.open) dialogo?.showModal();
    return () => {
      if (dialogo?.open) dialogo.close();
      if (previo instanceof HTMLElement && previo.isConnected) previo.focus();
    };
  }, []);
  return (
    <dialog ref={ref} aria-labelledby={id}
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-full overflow-y-auto border-l border-neutral-200 bg-white p-0 text-neutral-900 shadow-lg backdrop:bg-neutral-950/40 sm:max-w-[560px] dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
      onCancel={(evento) => { evento.preventDefault(); onClose(); }}
      onClick={(evento) => { if (evento.target === ref.current) onClose(); }}>
      <div className="min-h-full">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-neutral-200 bg-white px-5 py-4 dark:border-neutral-700 dark:bg-neutral-900">
          <h3 id={id} className="text-lg font-semibold">{titulo}</h3>
          <Button aria-label="Cerrar el detalle" variant="ghost" size="sm" type="button" className="min-h-9 dark:text-neutral-200" onClick={onClose}><X size={20} aria-hidden="true" /></Button>
        </header>
        <div className="space-y-5 p-5">{children}</div>
      </div>
    </dialog>
  );
}

export function DetalleDiagnosticoDrawer({ fila, filtros, onClose, onRegistros }: {
  fila: FilaDiagnostico; filtros: FiltrosAnalitica; onClose: () => void; onRegistros: () => void;
}) {
  const [resumen, setResumen] = useState<AnaliticaDiagnosticos | null>();
  const [reintento, setReintento] = useState(0);
  const { codigo, sistema, variante } = fila;
  const consulta = useMemo(() => ({ ...filtros, codigo, sistema, variante }), [filtros, codigo, sistema, variante]);
  useEffect(() => {
    const controller = new AbortController();
    reportesApi.getAnaliticaDiagnosticos(consulta, controller.signal)
      .then((datos) => { if (!controller.signal.aborted) setResumen(datos); })
      .catch(() => { if (!controller.signal.aborted) setResumen(null); });
    return () => controller.abort();
  }, [consulta, reintento]);

  return (
    <PanelLateral titulo="Detalle del diagnóstico" onClose={onClose}>
      <div>
        <p className={`font-mono text-sm ${secundario}`}>{sistemaLabel(sistema)} · {codigo}</p>
        <h4 className="mt-1 text-xl font-semibold">{fila.nombre}</h4>
      </div>
      <Medidas filas={[
        ['Pacientes únicos', numero.format(fila.pacientes)], ['Registros', numero.format(fila.registros)],
        ['Definitivos / presuntivos', `${numero.format(fila.confirmados)} / ${numero.format(fila.presuntivos)}`],
      ]} />
      <section className="space-y-2"><PacientesAsociados filtros={consulta} /></section>
      {resumen === undefined && <div role="status" aria-label="Cargando detalle"><Skeleton className="h-24 w-full" /></div>}
      {resumen === null && <p role="alert" className="text-sm">No se pudo cargar el reparto por especialidad.{' '}
        <button type="button" className="underline" onClick={() => { setResumen(undefined); setReintento((valor) => valor + 1); }}>Reintentar</button></p>}
      {resumen && resumen.especialidades.length > 0 && (
        <section className="space-y-2">
          <h4 className="text-sm font-semibold">Pacientes por especialidad</h4>
          <Medidas filas={resumen.especialidades.map(({ nombre, pacientes }) => [nombre, numero.format(pacientes)])} />
        </section>
      )}
      <Button type="button" onClick={onRegistros}>Ver todos sus registros</Button>
    </PanelLateral>
  );
}

function PacientesAsociados({ filtros }: { filtros: FiltrosAnalitica }) {
  const [page, setPage] = useState(1);
  const [reintento, setReintento] = useState(0);
  const [resultado, setResultado] = useState<PacientesPorDiagnosticoReporte | null>();
  useEffect(() => {
    const controller = new AbortController();
    reportesApi.getPacientesAnalitica({ ...filtros, page, limit: 8 }, controller.signal)
      .then((datos) => { if (!controller.signal.aborted) setResultado(datos); })
      .catch(() => { if (!controller.signal.aborted) setResultado(null); });
    return () => controller.abort();
  }, [filtros, page, reintento]);
  return (
    <>
      <h4 className="text-sm font-semibold">Pacientes asociados</h4>
      {resultado === undefined && <p role="status" className={`text-sm ${secundario}`}>Cargando pacientes…</p>}
      {resultado === null && <p role="alert" className="text-sm">No se pudieron cargar los pacientes.{' '}
        <button type="button" className="underline" onClick={() => { setResultado(undefined); setReintento((valor) => valor + 1); }}>Reintentar</button>
      </p>}
      {resultado && (resultado.items.length ? <>
        <ul className="divide-y divide-neutral-100 text-sm dark:divide-neutral-700">
          {resultado.items.map((item) => <li key={item.id} className="flex flex-wrap justify-between gap-1 py-1.5">
            <span>{formatearNombrePropio(item.apellidos)}, {formatearNombrePropio(item.nombres)}</span><span className={secundario}>{item.numeroIdentificacion}</span>
          </li>)}
        </ul>
        <ReportPagination page={page} limit={resultado.limit} total={resultado.total}
          onPageChange={(nueva) => { setResultado(undefined); setPage(nueva); }} />
      </> : <p className={`text-sm ${secundario}`}>No hay pacientes en esta página.</p>)}
    </>
  );
}

function Medidas({ filas }: { filas: Array<[string, string]> }) {
  return <dl className="divide-y divide-neutral-100 text-sm dark:divide-neutral-700">
    {filas.map(([etiqueta, valor]) => <div key={etiqueta} className="flex justify-between gap-3 py-2">
      <dt className={secundario}>{etiqueta}</dt><dd className="text-right font-semibold tabular-nums">{valor}</dd>
    </div>)}
  </dl>;
}
