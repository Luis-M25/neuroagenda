import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { reportesApi } from '@/lib/api/reportes.api';
import type { AnaliticaDiagnosticos, FilaDiagnostico, FiltrosAnalitica, RegistroAnalitica } from '@/types/diagnosticos-analitica';
import type { PacientesPorDiagnosticoReporte } from '@/types/reportes';
import { conteoSobreTotal, estadoDiagnosticoLabel, numero, secundario, sistemaLabel } from './analitica.utils';
import { formatFechaEc } from './reportes.utils';
import { ReportPagination } from './ReportPagination';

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
      className="fixed inset-y-0 left-auto right-0 m-0 h-[100dvh] max-h-none w-full max-w-full overflow-y-auto border-l border-slate-200 bg-white p-0 text-slate-900 shadow-lg backdrop:bg-slate-950/40 sm:max-w-[560px] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      onCancel={(evento) => { evento.preventDefault(); onClose(); }}
      onClick={(evento) => { if (evento.target === ref.current) onClose(); }}>
      <div className="min-h-full">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-4 dark:border-slate-700 dark:bg-slate-900">
          <h3 id={id} className="text-lg font-semibold">{titulo}</h3>
          <Button aria-label="Cerrar el detalle" variant="ghost" size="sm" type="button" className="min-h-9 dark:text-slate-200" onClick={onClose}><X size={20} aria-hidden="true" /></Button>
        </header>
        <div className="space-y-5 p-5">{children}</div>
      </div>
    </dialog>
  );
}

export function DetalleDiagnosticoDrawer({ fila, filtros, onClose, onRegistros, onAnalizar }: {
  fila: FilaDiagnostico; filtros: FiltrosAnalitica; onClose: () => void; onRegistros: () => void; onAnalizar: () => void;
}) {
  const [datos, setDatos] = useState<{ resumen: AnaliticaDiagnosticos; registros: RegistroAnalitica[] } | null>();
  const [reintento, setReintento] = useState(0);
  const { codigo, sistema, variante } = fila;
  const consulta = useMemo(() => ({ ...filtros, codigo, sistema, variante }), [filtros, codigo, sistema, variante]);
  useEffect(() => {
    const controller = new AbortController();
    Promise.all([
      reportesApi.getAnaliticaDiagnosticos(consulta, controller.signal),
      reportesApi.getRegistrosAnalitica({ ...consulta, page: 1, limit: 8 }, controller.signal),
    ]).then(([resumen, lista]) => {
      if (!controller.signal.aborted) setDatos({ resumen, registros: lista.items });
    }).catch(() => { if (!controller.signal.aborted) setDatos(null); });
    return () => controller.abort();
  }, [consulta, reintento]);

  return (
    <PanelLateral titulo="Detalle del diagnóstico" onClose={onClose}>
      <div>
        <p className={`font-mono text-sm ${secundario}`}>{sistemaLabel(sistema)} · {codigo}</p>
        <h4 className="mt-1 text-xl font-semibold">{fila.nombre}</h4>
      </div>
      <Medidas filas={[
        ['Pacientes únicos', numero.format(fila.pacientes)], ['Registros diagnósticos', numero.format(fila.registros)],
        ['Confirmados', numero.format(fila.confirmados)], ['Presuntivos', numero.format(fila.presuntivos)],
      ]} />
      {datos === undefined && <div role="status" aria-label="Cargando detalle"><Skeleton className="h-40 w-full" /></div>}
      {datos === null && <p role="alert" className="text-sm">No se pudo cargar el detalle.{' '}
        <button type="button" className="underline" onClick={() => { setDatos(undefined); setReintento((valor) => valor + 1); }}>Reintentar</button></p>}
      {datos && (
        <>
          <p className={`text-sm ${secundario}`}>
            Con este diagnóstico: {conteoSobreTotal(datos.resumen.total.pacientes, datos.resumen.basePacientes, 'pacientes')}.
          </p>
          <section className="space-y-2">
            <PacientesAsociados filtros={consulta} />
          </section>
          <section className="space-y-2">
            <h4 className="text-sm font-semibold">Pacientes únicos por especialidad</h4>
            <Medidas filas={datos.resumen.especialidades.map(({ nombre, pacientes }) => [nombre, numero.format(pacientes)])} />
          </section>
          <section className="space-y-2">
            <h4 className="text-sm font-semibold">Registros asociados recientes</h4>
            {datos.registros.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800"><tr>
                    {['Fecha', 'Paciente', 'Estado', 'Especialista'].map((label) => <th key={label} scope="col" className="px-2 py-2">{label}</th>)}
                  </tr></thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                    {datos.registros.map((registro) => <tr key={registro.id}>
                      <td className="whitespace-nowrap px-2 py-2">{formatFechaEc(registro.fecha)}</td><td className="px-2 py-2">{registro.paciente}</td>
                      <td className="px-2 py-2">{estadoDiagnosticoLabel(registro.estado)}</td><td className="px-2 py-2">{registro.especialista}</td>
                    </tr>)}
                  </tbody>
                </table>
              </div>
            ) : <p className={`text-sm ${secundario}`}>No hay registros asociados para estos filtros.</p>}
          </section>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={onRegistros}>Ver registros del diagnóstico</Button>
        <Button type="button" variant="outline" className="dark:text-slate-200" onClick={onAnalizar}>Analizar este diagnóstico</Button>
      </div>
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
        <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-700">
          {resultado.items.map((item) => <li key={item.id} className="flex flex-wrap justify-between gap-1 py-1.5">
            <span>{item.apellidos}, {item.nombres}</span><span className={secundario}>{item.numeroIdentificacion}</span>
          </li>)}
        </ul>
        <ReportPagination page={page} limit={resultado.limit} total={resultado.total}
          onPageChange={(nueva) => { setResultado(undefined); setPage(nueva); }} />
      </> : <p className={`text-sm ${secundario}`}>No hay pacientes en esta página.</p>)}
    </>
  );
}

export function DetalleRegistroDrawer({ registro, onClose }: { registro: RegistroAnalitica; onClose: () => void }) {
  return (
    <PanelLateral titulo="Registro diagnóstico" onClose={onClose}>
      <p className={`font-mono text-sm ${secundario}`}>{sistemaLabel(registro.sistema)} · {registro.codigo}</p>
      <h4 className="text-xl font-semibold">{registro.descripcion}</h4>
      <Medidas filas={[
        ['Fecha de registro', formatFechaEc(registro.fecha)], ['Paciente', registro.paciente], ['Identificación', registro.identificacion],
        ['Especialidad', registro.especialidad], ['Especialista', registro.especialista], ['Estado', estadoDiagnosticoLabel(registro.estado)],
        ['Firma de la historia clínica', registro.firmada ? 'Firmada' : 'Sin firmar'],
      ]} />
      <p className={`text-sm ${secundario}`}>Vista de solo lectura.</p>
    </PanelLateral>
  );
}

function Medidas({ filas }: { filas: Array<[string, string]> }) {
  return <dl className="divide-y divide-slate-100 text-sm dark:divide-slate-700">
    {filas.map(([etiqueta, valor]) => <div key={etiqueta} className="flex justify-between gap-3 py-2">
      <dt className={secundario}>{etiqueta}</dt><dd className="text-right font-semibold tabular-nums">{valor}</dd>
    </div>)}
  </dl>;
}
