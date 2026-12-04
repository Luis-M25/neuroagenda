import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import type { FiltrosDiagnosticosReporte, OpcionesDiagnosticosReporte } from '@/types/reportes';
import { etiquetaDiagnostico } from './GraficasDiagnosticos';
import { fieldClass } from './reportes.utils';

type Filtros = FiltrosDiagnosticosReporte;
type Opciones = OpcionesDiagnosticosReporte;
const campo = 'block min-w-0 space-y-1 text-sm font-medium';
const normalizar = (texto: string) => texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function FiltrosPacientesDiagnostico({ filtros, opciones, error, onChange, onAplicar, onRestablecer, onReintentar }: {
  filtros: Filtros;
  opciones: Opciones | null | undefined;
  error: string;
  onChange: (filtros: Filtros) => void;
  onAplicar: (event: FormEvent) => void;
  onRestablecer: () => void;
  onReintentar: () => void;
}) {
  const [busqueda, setBusqueda] = useState('');
  const especialistas = new Map(opciones?.especialistas
    .filter((item) => !filtros.especialidad || item.especialidad === filtros.especialidad)
    .map((item) => [item.id, item.nombre]));
  const seleccionado = filtros.codigo ? `${filtros.sistema}:${filtros.codigo}` : '';
  const diagnosticos = (opciones?.diagnosticos ?? []).filter((item) => {
    if (`${item.sistema}:${item.codigo}` === seleccionado) return true;
    const coincideSistema = !filtros.sistemaFiltro || item.sistema === filtros.sistemaFiltro;
    return coincideSistema && normalizar(etiquetaDiagnostico(item)).includes(normalizar(busqueda.trim()));
  });

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold text-neutral-900">Pacientes por diagnóstico</h2>
        <p className="text-sm text-neutral-600">El período usa la fecha de registro del diagnóstico e incluye ambos días (hora de Ecuador).</p>
      </div>
      <form onSubmit={onAplicar} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className={campo}>Desde
            <input type="date" required className={fieldClass} value={filtros.fechaInicio}
              aria-describedby={error ? 'diagnosticos-error-fechas' : undefined}
              onChange={(event) => onChange({ ...filtros, fechaInicio: event.target.value })} />
          </label>
          <label className={campo}>Hasta
            <input type="date" required className={fieldClass} value={filtros.fechaFin}
              aria-describedby={error ? 'diagnosticos-error-fechas' : undefined}
              onChange={(event) => onChange({ ...filtros, fechaFin: event.target.value })} />
          </label>
          <label className={campo}>Especialidad
            <select className={fieldClass} value={filtros.especialidad ?? ''} onChange={(event) => {
              const especialidad = event.target.value || undefined;
              const conservaEspecialista = opciones?.especialistas.some((item) =>
                item.id === filtros.especialistaId && (!especialidad || item.especialidad === especialidad));
              onChange({ ...filtros, especialidad, especialistaId: conservaEspecialista ? filtros.especialistaId : undefined });
            }}>
              <option value="">Todas las especialidades</option>
              {filtros.especialidad && !opciones?.especialidades.includes(filtros.especialidad) &&
                <option value={filtros.especialidad}>{filtros.especialidad} (sin opciones para el período)</option>}
              {opciones?.especialidades.map((nombre) => <option key={nombre}>{nombre}</option>)}
            </select>
          </label>
          <label className={campo}>Especialista
            <select className={fieldClass} value={filtros.especialistaId ?? ''}
              onChange={(event) => onChange({ ...filtros, especialistaId: event.target.value || undefined })}>
              <option value="">Todos los especialistas</option>
              {filtros.especialistaId && !especialistas.has(filtros.especialistaId) &&
                <option value={filtros.especialistaId}>Especialista seleccionado (sin opciones para el período)</option>}
              {Array.from(especialistas).map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
            </select>
          </label>
          <label className={campo}>Sistema diagnóstico
            <select className={fieldClass} value={filtros.sistemaFiltro ?? ''} onChange={(event) => {
              const sistemaFiltro = (event.target.value || undefined) as Filtros['sistemaFiltro'];
              const conservar = !sistemaFiltro || sistemaFiltro === filtros.sistema;
              setBusqueda('');
              onChange({ ...filtros, sistemaFiltro, codigo: conservar ? filtros.codigo : undefined, sistema: conservar ? filtros.sistema : undefined });
            }}>
              <option value="">Todos los sistemas</option>
              <option value="CIE10">CIE-10</option>
              <option value="DSM5">DSM-5</option>
            </select>
          </label>
          <label className={campo}>Estado del diagnóstico
            <select className={fieldClass} value={filtros.estado ?? ''}
              onChange={(event) => onChange({ ...filtros, estado: (event.target.value || undefined) as Filtros['estado'] })}>
              <option value="">Todos los estados</option>
              <option value="PRESUNTIVO">Presuntivo</option>
              <option value="DEFINITIVO">Definitivo</option>
            </select>
          </label>
          <label className={campo}>Firma de la historia clínica
            <select className={fieldClass} value={filtros.firma ?? ''}
              onChange={(event) => onChange({ ...filtros, firma: (event.target.value || undefined) as Filtros['firma'] })}>
              <option value="">Todas las historias</option>
              <option value="FIRMADA">Firmadas</option>
              <option value="SIN_FIRMAR">Sin firmar</option>
            </select>
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={campo}>Buscar diagnóstico
            <input type="search" className={fieldClass} value={busqueda} onChange={(event) => setBusqueda(event.target.value)}
              placeholder="Escribe el código o el nombre" />
          </label>
          <label className={campo}>Diagnóstico
            <select className={fieldClass} value={seleccionado} onChange={(event) => {
              const item = diagnosticos.find(({ sistema, codigo }) => `${sistema}:${codigo}` === event.target.value);
              onChange({ ...filtros, sistema: item?.sistema, codigo: item?.codigo });
            }}>
              <option value="">{busqueda && !diagnosticos.length ? 'Sin coincidencias para la búsqueda' : 'Todos los diagnósticos'}</option>
              {seleccionado && !diagnosticos.some((item) => `${item.sistema}:${item.codigo}` === seleccionado) &&
                <option value={seleccionado}>{filtros.codigo} (sin opciones para el período)</option>}
              {diagnosticos.map((item) => (
                <option key={`${item.sistema}:${item.codigo}`} value={`${item.sistema}:${item.codigo}`}>
                  {etiquetaDiagnostico(item)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {error && <p id="diagnosticos-error-fechas" role="alert" className="text-sm text-danger-700">{error}</p>}
        {opciones === undefined && <p role="status" className="text-sm text-neutral-600">Cargando opciones del período…</p>}
        {opciones === null && (
          <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-danger-700">No se pudieron cargar las opciones del período.</p>
            <Button size="sm" type="button" variant="outline" onClick={onReintentar}>Volver a cargar opciones</Button>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="submit">Aplicar filtros</Button>
          <Button type="button" variant="outline" onClick={() => { setBusqueda(''); onRestablecer(); }}>Restablecer</Button>
        </div>
      </form>
    </Card>
  );
}
