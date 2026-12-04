import { useEffect, useId, useState } from 'react';
import { Search, X } from 'lucide-react';
import { reportesApi } from '@/lib/api/reportes.api';
import { isValidDate } from '@/lib/utils';
import type { FiltrosAnalitica, OpcionDiagnostico } from '@/types/diagnosticos-analitica';
import { campoAnalitica, claveDiagnostico, etiquetaDiagnostico, secundario, sistemaLabel, superficie } from './analitica.utils';

export function DiagnosticoCombobox({ filtros, seleccionado, onChange }: {
  filtros: FiltrosAnalitica;
  seleccionado?: OpcionDiagnostico;
  onChange: (opcion?: OpcionDiagnostico) => void;
}) {
  const id = useId();
  const [texto, setTexto] = useState('');
  const [abierto, setAbierto] = useState(false);
  const [indice, setIndice] = useState(-1);
  const [respuesta, setRespuesta] = useState<{ clave: string; items: OpcionDiagnostico[] | null }>();
  const { fechaInicio, fechaFin, sistemaFiltro } = filtros;
  const q = texto.trim();
  const rangoValido = isValidDate(fechaInicio) && isValidDate(fechaFin) && fechaInicio <= fechaFin;
  const claveConsulta = JSON.stringify([fechaInicio, fechaFin, sistemaFiltro, q]);
  const consultando = abierto && !seleccionado && rangoValido && q.length >= 2;
  const resultado = respuesta?.clave === claveConsulta ? respuesta.items : undefined;
  const opciones = resultado ?? [];
  const puedeElegir = consultando && opciones.length > 0;

  useEffect(() => {
    if (!consultando) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      reportesApi.buscarDiagnosticosReporte({ fechaInicio, fechaFin, sistemaFiltro }, q, controller.signal)
        .then((items) => { if (!controller.signal.aborted) setRespuesta({ clave: claveConsulta, items }); })
        .catch(() => { if (!controller.signal.aborted) setRespuesta({ clave: claveConsulta, items: null }); });
    }, 300);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [consultando, fechaInicio, fechaFin, sistemaFiltro, q, claveConsulta]);

  function elegir(opcion: OpcionDiagnostico) {
    onChange(opcion);
    setAbierto(false);
    setTexto('');
    setIndice(-1);
  }

  return (
    <div className="relative min-w-0 space-y-1">
      <label htmlFor={id} className="block text-sm font-medium lg:sr-only">Diagnóstico</label>
      <div className="relative">
        <Search className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${secundario}`} size={16} aria-hidden="true" />
        <input id={id} role="combobox" aria-autocomplete="list" aria-expanded={puedeElegir}
          aria-controls={puedeElegir ? `${id}-opciones` : undefined}
          aria-activedescendant={puedeElegir && opciones[indice] ? `${id}-opcion-${indice}` : undefined}
          placeholder="Buscar diagnóstico por código o nombre..." className={`${campoAnalitica} pl-9 pr-10`}
          value={seleccionado ? etiquetaDiagnostico(seleccionado) : texto} maxLength={seleccionado ? undefined : 100}
          readOnly={Boolean(seleccionado)}
          onFocus={() => setAbierto(true)} onBlur={() => { setAbierto(false); setIndice(-1); }}
          onChange={(event) => {
            setTexto(event.target.value);
            setAbierto(true);
            setIndice(-1);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') { setAbierto(false); setIndice(-1); return; }
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              if (!seleccionado) setAbierto(true);
              if (!opciones.length) return;
              event.preventDefault();
              const siguiente = event.key === 'ArrowDown' ? (indice + 1) % opciones.length : (indice <= 0 ? opciones.length - 1 : indice - 1);
              setIndice(siguiente);
              document.getElementById(`${id}-opcion-${siguiente}`)?.scrollIntoView?.({ block: 'nearest' });
            }
            if (event.key === 'Enter' && consultando) {
              event.preventDefault();
              if (opciones[indice]) elegir(opciones[indice]);
            }
          }} />
        {(seleccionado || texto) && (
          <button type="button" aria-label="Limpiar diagnóstico" className="absolute right-1 top-1/2 grid h-7 w-8 -translate-y-1/2 place-items-center rounded focus-visible:ring-2 focus-visible:ring-primary-500"
            onClick={() => { onChange(undefined); setTexto(''); setIndice(-1); document.getElementById(id)?.focus(); }}>
            <X size={17} aria-hidden="true" />
          </button>
        )}
      </div>
      {abierto && !seleccionado && q.length >= 2 && (
        <div className={`absolute inset-x-0 z-20 max-h-64 overflow-y-auto rounded-lg border shadow-sm ${superficie}`}>
          {!rangoValido && <p role="status" className={`p-3 text-sm ${secundario}`}>Selecciona primero un período válido.</p>}
          {consultando && resultado === undefined && <p role="status" className={`p-3 text-sm ${secundario}`}>Buscando diagnósticos…</p>}
          {consultando && resultado === null && <p role="alert" className="p-3 text-sm">No se pudo buscar. Modifica el texto para reintentar.</p>}
          {consultando && resultado?.length === 0 && <p role="status" className={`p-3 text-sm ${secundario}`}>No hay diagnósticos que coincidan.</p>}
          {puedeElegir && (
            <ul id={`${id}-opciones`} role="listbox" aria-label="Diagnósticos disponibles" className="py-1">
              {opciones.map((opcion, pos) => (
                <li key={claveDiagnostico(opcion)} id={`${id}-opcion-${pos}`} role="option" aria-selected={pos === indice}
                  className={`cursor-pointer px-3 py-2 text-sm hover:bg-primary-50 dark:hover:bg-slate-800 ${pos === indice ? 'bg-primary-50 dark:bg-slate-800' : ''}`}
                  onMouseDown={(event) => event.preventDefault()} onClick={() => elegir(opcion)}>
                  {(pos === 0 || opciones[pos - 1].sistema !== opcion.sistema) && (
                    <span aria-hidden="true" className={`mb-0.5 block text-xs font-semibold ${secundario}`}>{sistemaLabel(opcion.sistema)}</span>
                  )}
                  {etiquetaDiagnostico(opcion)}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
