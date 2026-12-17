'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { reportesApi } from '@/lib/api/reportes.api';
import { isValidDate } from '@/lib/utils';
import type { DiagnosticoPacienteReporte, PacienteReporte, ReportePaginado } from '@/types/reportes';
import { estadoLabel, fieldClass, formatFechaEc } from './reportes.utils';
import { nombreVisible } from '@/lib/nombres-persona';

type Filtro = { pacienteId: string; fechaInicio: string; fechaFin: string; page: number };
type Resultado = ReportePaginado<DiagnosticoPacienteReporte>;

export function DiagnosticosPacienteTab() {
  const [texto, setTexto] = useState('');
  const [paciente, setPaciente] = useState<PacienteReporte | null>(null);
  const [busqueda, setBusqueda] = useState<{ texto: string; pacientes: PacienteReporte[] | null }>();
  const [fechaFin, setFechaFin] = useState(() => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guayaquil' }).format(new Date()));
  const [fechaInicio, setFechaInicio] = useState(() => `${fechaFin.slice(0, 7)}-01`);
  const [filtro, setFiltro] = useState<Filtro | null>(null);
  const [resultado, setResultado] = useState<{ filtro: Filtro; datos: Resultado | null }>();
  const [error, setError] = useState('');
  const [descargando, setDescargando] = useState<'paciente' | 'todos'>();
  const q = texto.trim();
  const sugerencias = busqueda?.texto === q ? busqueda : undefined;
  const respuesta = resultado?.filtro === filtro ? resultado : undefined;

  useEffect(() => {
    if (paciente || q.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const pacientes = await reportesApi.buscarPacientesConHc(q, 12, controller.signal);
        if (!controller.signal.aborted) setBusqueda({ texto: q, pacientes });
      } catch {
        if (!controller.signal.aborted) setBusqueda({ texto: q, pacientes: null });
      }
    }, 180);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [paciente, q]);

  useEffect(() => {
    if (!filtro) return;
    const controller = new AbortController();
    const { pacienteId, ...params } = filtro;
    reportesApi.getDiagnosticosPorPaciente(pacienteId, params, controller.signal)
      .then((datos) => { if (!controller.signal.aborted) setResultado({ filtro, datos }); })
      .catch(() => { if (!controller.signal.aborted) setResultado({ filtro, datos: null }); });
    return () => controller.abort();
  }, [filtro]);

  function validarFechas() {
    const mensaje = !isValidDate(fechaInicio) || !isValidDate(fechaFin) ? 'Seleccione las fechas Desde y Hasta.'
      : fechaFin < fechaInicio ? 'La fecha Hasta debe ser igual o posterior a la fecha Desde.' : '';
    setError(mensaje);
    return !mensaje;
  }

  function filtrar(event: FormEvent) {
    event.preventDefault();
    if (!paciente) return setError('Seleccione un paciente de los resultados.');
    if (!validarFechas()) return;
    setFiltro({ pacienteId: paciente.id, fechaInicio, fechaFin, page: 1 });
  }

  async function descargar(alcance: 'paciente' | 'todos') {
    if (descargando || (alcance === 'paciente' && !paciente) || !validarFechas()) return;
    setDescargando(alcance);
    try {
      await reportesApi.descargarDiagnosticosPdf({
        fechaInicio, fechaFin, ...(alcance === 'paciente' && paciente ? { pacienteId: paciente.id } : {}),
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo descargar el PDF.');
    } finally {
      setDescargando(undefined);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <form onSubmit={filtrar} className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold text-neutral-900">Diagnósticos por paciente</h2>
            <p className="text-sm text-neutral-600">El rango usa la fecha de registro del diagnóstico e incluye ambos días.</p>
          </div>
          <div className="max-w-xl space-y-1">
            <label htmlFor="diagnosticos-paciente" className="block text-sm font-medium">Buscar paciente</label>
            <input id="diagnosticos-paciente" type="search" maxLength={120} placeholder="Nombre, apellido, cédula o pasaporte"
              value={texto} className={fieldClass}
              onChange={(event) => {
                setTexto(event.target.value);
                setPaciente(null);
                setFiltro(null);
                setBusqueda(undefined);
                setError('');
              }} />
            {paciente && <p className="text-xs text-primary-700">Paciente seleccionado</p>}
            {!paciente && q.length >= 2 && (
              <>
                <p role="status" className="text-xs text-neutral-600">
                  {!sugerencias ? 'Buscando pacientes…' : sugerencias.pacientes === null ? 'No se pudo buscar. Vuelva a escribir para reintentar.'
                    : sugerencias.pacientes.length ? 'Seleccione un paciente de la lista.' : 'No se encontraron pacientes con historia clínica.'}
                </p>
                {!!sugerencias?.pacientes?.length && (
                  <ul aria-label="Pacientes encontrados" className="max-h-56 divide-y divide-neutral-100 overflow-y-auto rounded-lg border border-neutral-200">
                    {sugerencias.pacientes.map((item) => (
                      <li key={item.id}>
                        <button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-primary-50 focus-visible:outline-primary-600" onClick={() => {
                          setPaciente(item);
                          setTexto(`${nombreVisible(item)} — ${item.numeroIdentificacion}`);
                          setError('');
                        }}>{nombreVisible(item)} · {item.numeroIdentificacion}</button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="space-y-1 text-sm font-medium">Desde
              <input type="date" className={fieldClass} value={fechaInicio} onChange={(event) => { setFechaInicio(event.target.value); setError(''); }} />
            </label>
            <label className="space-y-1 text-sm font-medium">Hasta
              <input type="date" className={fieldClass} value={fechaFin} onChange={(event) => { setFechaFin(event.target.value); setError(''); }} />
            </label>
            <Button type="submit">Filtrar diagnósticos</Button>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-neutral-100 pt-3">
            <Button type="button" variant="outline" icon={<Download size={16} />} disabled={!paciente || !!descargando}
              loading={descargando === 'paciente'} onClick={() => descargar('paciente')}>PDF del paciente</Button>
            <Button type="button" variant="outline" icon={<Download size={16} />} disabled={!!descargando}
              loading={descargando === 'todos'} onClick={() => descargar('todos')}>PDF de todos los pacientes</Button>
          </div>
          {error && <p role="alert" className="text-sm text-danger-700">{error}</p>}
        </form>
      </Card>
      {filtro && !respuesta && <p role="status" className="text-sm text-neutral-600">Cargando diagnósticos…</p>}
      {respuesta?.datos === null && <p role="alert" className="text-sm text-danger-700">No se pudieron cargar los diagnósticos. Pulse Filtrar diagnósticos para reintentar.</p>}
      {respuesta?.datos && filtro && (
        <Resultados datos={respuesta.datos} filtro={filtro} cambiarPagina={(page) => setFiltro({ ...filtro, page })} />
      )}
    </div>
  );
}

function Resultados({ datos, filtro, cambiarPagina }: { datos: Resultado; filtro: Filtro; cambiarPagina: (page: number) => void }) {
  const paginas = Math.max(1, Math.ceil(datos.total / datos.limit));
  return (
    <Card className="space-y-3">
      <p role="status" className="text-sm text-neutral-700">
        <strong>{datos.total}</strong> diagnósticos · {formatFechaEc(`${filtro.fechaInicio}T12:00:00Z`)} al {formatFechaEc(`${filtro.fechaFin}T12:00:00Z`)}
      </p>
      {datos.items.length ? (
        <div>
          <table aria-label="Diagnósticos del paciente en el período" role="table" className="responsive-list-table w-full text-left text-sm">
            <thead role="rowgroup" className="border-b border-neutral-200 bg-neutral-50">
              <tr role="row">
                {['Fecha', 'Código y sistema', 'Diagnóstico', 'Especialidad y especialista', 'Estado'].map((campo) => (
                  <th key={campo} scope="col" className={`px-3 py-2 font-semibold ${campo === 'Diagnóstico' ? 'xl:w-2/5' : ''}`}>{campo}</th>
                ))}
              </tr>
            </thead>
            <tbody role="rowgroup" className="divide-y divide-neutral-100">
              {datos.items.map((item) => (
                <tr role="row" key={item.id} className="align-top">
                  <td role="cell" data-label="Fecha" className="px-3 py-2">{formatFechaEc(item.fecha)}</td>
                  <td role="cell" data-label="Código y sistema" className="px-3 py-2"><strong>{item.codigo}</strong><div className="text-xs text-neutral-600">{item.sistema}</div></td>
                  <td role="cell" data-label="Diagnóstico" data-wide="" className="whitespace-pre-wrap wrap-break-word px-3 py-2">{item.descripcion}</td>
                  <td role="cell" data-label="Especialidad y especialista" data-wide="" className="px-3 py-2">{item.especialidad}<div className="text-xs text-neutral-600">{item.especialista}</div></td>
                  <td role="cell" data-label="Estado" data-wide="" className="space-y-1 px-3 py-2">
                    <Badge variant="neutral">{estadoLabel(item.estado)}</Badge>
                    <div className="text-xs text-neutral-600">{estadoLabel(item.tipo)} · {item.firmada ? 'HC firmada' : 'HC sin firmar'}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="text-sm text-neutral-600">No hay diagnósticos activos para este paciente en las fechas seleccionadas.</p>}
      {paginas > 1 && (
        <nav aria-label="Páginas del reporte" className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" disabled={datos.page <= 1} onClick={() => cambiarPagina(datos.page - 1)}>Anterior</Button>
          <span className="text-sm">Página {datos.page} de {paginas}</span>
          <Button type="button" size="sm" variant="outline" disabled={datos.page >= paginas} onClick={() => cambiarPagina(datos.page + 1)}>Siguiente</Button>
        </nav>
      )}
    </Card>
  );
}
