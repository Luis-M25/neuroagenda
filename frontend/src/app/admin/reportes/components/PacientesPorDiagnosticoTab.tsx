'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { reportesApi } from '@/lib/api/reportes.api';
import { isValidDate } from '@/lib/utils';
import type {
  FiltrosDiagnosticosReporte, OpcionesDiagnosticosReporte, PacientesPorDiagnosticoReporte, ResumenDiagnosticosReporte,
} from '@/types/reportes';
import { FiltrosPacientesDiagnostico } from './FiltrosPacientesDiagnostico';
import { GraficasDiagnosticos, porcentajeEc } from './GraficasDiagnosticos';
import { ReportPagination } from './ReportPagination';
import { formatFechaEc } from './reportes.utils';

type Filtros = FiltrosDiagnosticosReporte;
type Opciones = OpcionesDiagnosticosReporte;

function mesActual(): Filtros {
  const hoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guayaquil' }).format(new Date());
  return { fechaInicio: `${hoy.slice(0, 7)}-01`, fechaFin: hoy };
}

function validarRango(fechaInicio: string, fechaFin: string) {
  if (!isValidDate(fechaInicio) || !isValidDate(fechaFin)) return 'Selecciona las fechas Desde y Hasta.';
  return fechaFin < fechaInicio ? 'La fecha Hasta debe ser igual o posterior a la fecha Desde.' : '';
}

export function PacientesPorDiagnosticoTab() {
  const [filtros, setFiltros] = useState(mesActual);
  const [aplicados, setAplicados] = useState(filtros);
  const [opciones, setOpciones] = useState<{ periodo: string; datos: Opciones | null }>();
  const [recargarOpciones, setRecargarOpciones] = useState(0);
  const [resumen, setResumen] = useState<ResumenDiagnosticosReporte | null>();
  const [pagina, setPagina] = useState<number>();
  const [reporte, setReporte] = useState<PacientesPorDiagnosticoReporte | null>();
  const [recargarDetalle, setRecargarDetalle] = useState(0);
  const [error, setError] = useState('');
  const { fechaInicio, fechaFin } = filtros;
  const periodoOpciones = `${fechaInicio}:${fechaFin}`;
  const fechasValidas = !validarRango(fechaInicio, fechaFin);
  const pendientes = Object.keys({ ...filtros, ...aplicados }).some((clave) =>
    filtros[clave as keyof Filtros] !== aplicados[clave as keyof Filtros]);

  useEffect(() => {
    if (!fechasValidas) return;
    const controller = new AbortController();
    reportesApi.getOpcionesDiagnosticos({ fechaInicio, fechaFin }, controller.signal)
      .then((datos) => { if (!controller.signal.aborted) setOpciones({ periodo: periodoOpciones, datos }); })
      .catch(() => { if (!controller.signal.aborted) setOpciones({ periodo: periodoOpciones, datos: null }); });
    return () => controller.abort();
  }, [fechaInicio, fechaFin, fechasValidas, periodoOpciones, recargarOpciones]);

  useEffect(() => {
    const controller = new AbortController();
    reportesApi.getResumenDiagnosticos(aplicados, controller.signal)
      .then((datos) => { if (!controller.signal.aborted) setResumen(datos); })
      .catch(() => { if (!controller.signal.aborted) setResumen(null); });
    return () => controller.abort();
  }, [aplicados]);

  useEffect(() => {
    if (!pagina) return;
    const controller = new AbortController();
    reportesApi.getPacientesPorDiagnostico({ ...aplicados, page: pagina }, controller.signal)
      .then((datos) => { if (!controller.signal.aborted) setReporte(datos); })
      .catch(() => { if (!controller.signal.aborted) setReporte(null); });
    return () => controller.abort();
  }, [aplicados, pagina, recargarDetalle]);

  function aplicar(nuevos: Filtros, mostrarPacientes: boolean) {
    setError('');
    setFiltros(nuevos);
    setResumen(undefined);
    setReporte(undefined);
    setAplicados({ ...nuevos });
    setPagina(mostrarPacientes ? 1 : undefined);
  }

  function enviar(event: FormEvent) {
    event.preventDefault();
    const mensaje = validarRango(fechaInicio, fechaFin);
    if (mensaje) return setError(mensaje);
    aplicar(filtros, Boolean(pagina || filtros.codigo || filtros.especialidad || filtros.especialistaId ||
      filtros.estado || filtros.sistemaFiltro || filtros.firma));
  }

  function cambiarPagina(page: number) {
    setReporte(undefined);
    setPagina(page);
  }

  const periodoAplicado = `${formatFechaEc(`${aplicados.fechaInicio}T12:00:00Z`)} al ${formatFechaEc(`${aplicados.fechaFin}T12:00:00Z`)}`;

  return (
    <div className="space-y-4">
      <FiltrosPacientesDiagnostico filtros={filtros}
        opciones={!fechasValidas ? { diagnosticos: [], especialidades: [], especialistas: [] }
          : opciones?.periodo === periodoOpciones ? opciones.datos : undefined}
        error={error}
        onChange={(nuevos) => { setFiltros(nuevos); setError(''); }}
        onAplicar={enviar}
        onRestablecer={() => aplicar(mesActual(), false)}
        onReintentar={() => { setOpciones(undefined); setRecargarOpciones((valor) => valor + 1); }} />
      {pendientes && <p role="status" className="text-sm text-neutral-700">Hay filtros sin aplicar. Los resultados todavía corresponden a la última búsqueda.</p>}
      {resumen === undefined && <p role="status" className="text-sm text-neutral-600">Cargando resumen de diagnósticos…</p>}
      {resumen === null && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-danger-700">No se pudo cargar el resumen de diagnósticos.</p>
          <Button type="button" variant="outline" size="sm" onClick={() => {
            setResumen(undefined);
            if (pagina) setReporte(undefined);
            setAplicados({ ...aplicados });
          }}>Reintentar resumen</Button>
        </div>
      )}
      {resumen && (
        <GraficasDiagnosticos resumen={resumen} periodo={periodoAplicado}
          onFiltrar={pendientes ? undefined : (cambio) => aplicar({ ...aplicados, ...cambio }, true)} />
      )}
      {!pagina && !!resumen?.totalCoincidencias && (
        <Button type="button" variant="outline" disabled={pendientes} onClick={() => cambiarPagina(1)}>Ver pacientes</Button>
      )}
      {!!pagina && reporte === undefined && <p role="status" className="text-sm text-neutral-600">Cargando pacientes…</p>}
      {!!pagina && reporte === null && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-sm text-danger-700">No se pudo cargar el listado de pacientes.</p>
          <Button type="button" variant="outline" size="sm" onClick={() => {
            setReporte(undefined);
            setRecargarDetalle((valor) => valor + 1);
          }}>Reintentar listado</Button>
        </div>
      )}
      {reporte && <ListadoPacientes reporte={reporte} cambiarPagina={cambiarPagina} />}
    </div>
  );
}

function ListadoPacientes({ reporte, cambiarPagina }: {
  reporte: PacientesPorDiagnosticoReporte;
  cambiarPagina: (pagina: number) => void;
}) {
  return (
    <Card className="space-y-3">
      <h3 className="font-semibold text-neutral-900">Pacientes que coinciden</h3>
      <p role="status" className="text-sm text-neutral-700">
        <strong>{reporte.total} de {reporte.totalPeriodo}</strong> pacientes de la base
        {reporte.totalPeriodo > 0 && ` · ${porcentajeEc.format(reporte.porcentaje / 100)}`}
      </p>
      {reporte.items.length ? (
        <div className="overflow-x-auto">
          <table aria-label="Pacientes que coinciden con los filtros" className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">Paciente</th>
                <th scope="col" className="px-3 py-2 font-semibold">Identificación</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {reporte.items.map((paciente) => (
                <tr key={paciente.id}>
                  <td className="px-3 py-2">{paciente.apellidos}, {paciente.nombres}</td>
                  <td className="px-3 py-2 tabular-nums">{paciente.numeroIdentificacion}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-sm text-neutral-600">
          {reporte.total ? 'Esta página ya no contiene resultados.' : 'No hay pacientes que coincidan con los filtros.'}
        </p>
      )}
      {reporte.total > reporte.limit && reporte.items.length > 0 && (
        <ReportPagination page={reporte.page} limit={reporte.limit} total={reporte.total} onPageChange={cambiarPagina} />
      )}
      {!reporte.items.length && reporte.page > 1 && (
        <Button type="button" variant="outline" onClick={() => cambiarPagina(1)}>Volver a la primera página</Button>
      )}
    </Card>
  );
}
