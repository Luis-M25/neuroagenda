'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { reportesApi } from '@/lib/api/reportes.api';
import { isValidDate } from '@/lib/utils';
import type { CodigoDiagnosticoReporte, PacientesPorDiagnosticoReporte } from '@/types/reportes';
import { ReportPagination } from './ReportPagination';
import { fieldClass, formatFechaEc } from './reportes.utils';

type Rango = { fechaInicio: string; fechaFin: string };
type Consulta = { diagnostico: CodigoDiagnosticoReporte; page: number };
const porcentajeEc = new Intl.NumberFormat('es-EC', { style: 'percent', maximumFractionDigits: 2 });
const sistemas = { CIE10: 'CIE-10', DSM5: 'DSM-5' };

function etiqueta(diagnostico: CodigoDiagnosticoReporte) {
  const codigo = `${sistemas[diagnostico.sistema]} · ${diagnostico.codigo}`;
  return diagnostico.nombre ? `${codigo} — ${diagnostico.nombre}` : codigo;
}

function clave(diagnostico: CodigoDiagnosticoReporte) {
  return `${diagnostico.sistema}:${diagnostico.codigo}`;
}

export function PacientesPorDiagnosticoTab() {
  const [fechas, setFechas] = useState<Rango>(() => {
    const hoy = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guayaquil' }).format(new Date());
    return { fechaInicio: `${hoy.slice(0, 7)}-01`, fechaFin: hoy };
  });
  const [rango, setRango] = useState<Rango>();
  const [opciones, setOpciones] = useState<CodigoDiagnosticoReporte[] | null>();
  const [consulta, setConsulta] = useState<Consulta>();
  const [reporte, setReporte] = useState<PacientesPorDiagnosticoReporte | null>();
  const [errorFechas, setErrorFechas] = useState('');

  useEffect(() => {
    if (!rango) return;
    const controller = new AbortController();
    reportesApi.getCodigosDiagnosticos(rango, controller.signal)
      .then((datos) => { if (!controller.signal.aborted) setOpciones(datos); })
      .catch(() => { if (!controller.signal.aborted) setOpciones(null); });
    return () => controller.abort();
  }, [rango]);

  useEffect(() => {
    if (!rango || !consulta) return;
    const controller = new AbortController();
    const { sistema, codigo } = consulta.diagnostico;
    reportesApi.getPacientesPorDiagnostico({ ...rango, sistema, codigo, page: consulta.page }, controller.signal)
      .then((datos) => { if (!controller.signal.aborted) setReporte(datos); })
      .catch(() => { if (!controller.signal.aborted) setReporte(null); });
    return () => controller.abort();
  }, [rango, consulta]);

  function cambiarFecha(campo: keyof Rango, valor: string) {
    setFechas({ ...fechas, [campo]: valor });
    setErrorFechas('');
    setRango(undefined);
    setOpciones(undefined);
    setConsulta(undefined);
    setReporte(undefined);
  }

  function buscar(event: FormEvent) {
    event.preventDefault();
    if (!isValidDate(fechas.fechaInicio) || !isValidDate(fechas.fechaFin)) {
      return setErrorFechas('Selecciona las fechas Desde y Hasta.');
    }
    if (fechas.fechaFin < fechas.fechaInicio) {
      return setErrorFechas('La fecha Hasta debe ser igual o posterior a la fecha Desde.');
    }
    setErrorFechas('');
    setOpciones(undefined);
    setConsulta(undefined);
    setReporte(undefined);
    setRango({ ...fechas });
  }

  function consultar(diagnostico: CodigoDiagnosticoReporte, page: number) {
    setReporte(undefined);
    setConsulta({ diagnostico, page });
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900">Pacientes por diagnóstico</h2>
          <p className="text-sm text-neutral-600">Filtra por fecha de registro del diagnóstico. El rango incluye ambos días.</p>
        </div>
        <form onSubmit={buscar} className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-sm font-medium">Desde
            <input type="date" required className={fieldClass} value={fechas.fechaInicio}
              aria-describedby={errorFechas ? 'pacientes-diagnostico-fechas-error' : undefined}
              onChange={(event) => cambiarFecha('fechaInicio', event.target.value)} />
          </label>
          <label className="space-y-1 text-sm font-medium">Hasta
            <input type="date" required className={fieldClass} value={fechas.fechaFin}
              aria-describedby={errorFechas ? 'pacientes-diagnostico-fechas-error' : undefined}
              onChange={(event) => cambiarFecha('fechaFin', event.target.value)} />
          </label>
          <Button type="submit" disabled={!!rango && opciones === undefined}>Buscar diagnósticos</Button>
        </form>
        {errorFechas && <p id="pacientes-diagnostico-fechas-error" role="alert" className="text-sm text-danger-700">{errorFechas}</p>}
        {rango && opciones === undefined && <p role="status" className="text-sm text-neutral-600">Buscando diagnósticos…</p>}
        {opciones === null && <p role="alert" className="text-sm text-danger-700">No se pudieron cargar los diagnósticos. Vuelve a pulsar Buscar diagnósticos.</p>}
        {opciones?.length === 0 && <p role="status" className="text-sm text-neutral-600">No hay diagnósticos activos con código CIE-10 o DSM-5 en este período.</p>}
        {!!opciones?.length && (
          <label className="block max-w-2xl space-y-1 text-sm font-medium">Diagnóstico
            <select className={fieldClass} value={consulta ? clave(consulta.diagnostico) : ''} onChange={(event) => {
              const diagnostico = opciones.find((opcion) => clave(opcion) === event.target.value);
              if (diagnostico) consultar(diagnostico, 1);
            }}>
              <option value="" disabled>Selecciona un código o diagnóstico</option>
              {opciones.map((opcion) => <option key={clave(opcion)} value={clave(opcion)}>{etiqueta(opcion)}</option>)}
            </select>
          </label>
        )}
      </Card>
      {consulta && reporte === undefined && <p role="status" className="text-sm text-neutral-600">Cargando pacientes…</p>}
      {consulta && reporte === null && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-danger-700">No se pudo cargar el reporte de pacientes.</p>
          <Button type="button" size="sm" variant="outline" onClick={() => consultar(consulta.diagnostico, consulta.page)}>Reintentar</Button>
        </div>
      )}
      {consulta && reporte && rango && (
        <Card className="space-y-4">
          <div className="border-l-4 border-primary-500 pl-4">
            <p className="text-sm font-medium text-neutral-800">{etiqueta(consulta.diagnostico)}</p>
            <p className="text-xs text-neutral-600">{formatFechaEc(`${rango.fechaInicio}T12:00:00Z`)} al {formatFechaEc(`${rango.fechaFin}T12:00:00Z`)}</p>
            <p role="status" className="mt-2 text-sm text-neutral-700">
              <strong className="mr-2 text-2xl tabular-nums text-primary-700">
                {reporte.totalPeriodo ? porcentajeEc.format(reporte.porcentaje / 100) : '—'}
              </strong>
              {reporte.total} de {reporte.totalPeriodo} pacientes con diagnósticos registrados en el período
            </p>
            <p className="text-xs text-neutral-600">Cada paciente se cuenta una sola vez. Se incluyen diagnósticos activos, presuntivos y definitivos.</p>
          </div>
          {reporte.items.length ? (
            <div className="overflow-x-auto">
              <table aria-label="Pacientes con el diagnóstico seleccionado" className="w-full text-left text-sm">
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
          ) : <p className="text-sm text-neutral-600">{reporte.total ? 'Esta página ya no contiene resultados.' : 'No hay pacientes con este diagnóstico en el período.'}</p>}
          {reporte.total > reporte.limit && reporte.items.length > 0 && (
            <ReportPagination page={reporte.page} limit={reporte.limit} total={reporte.total}
              onPageChange={(page) => consultar(consulta.diagnostico, page)} />
          )}
          {!reporte.items.length && reporte.page > 1 && (
            <Button type="button" variant="outline" onClick={() => consultar(consulta.diagnostico, 1)}>Volver a la primera página</Button>
          )}
        </Card>
      )}
    </div>
  );
}
