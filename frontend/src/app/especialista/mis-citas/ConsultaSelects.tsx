import type { Dispatch, SetStateAction } from 'react';
import { Info, Stethoscope } from 'lucide-react';
import { FieldArea } from './CamposAtencion';
import { atencionRemota, cambiarConsulta, consultaInicial, esLlamada, guiaConsulta, requierePresencial, requiereSubsecuente, tipoAtencionVisible, tiposAtencion, tiposConsulta, type DatosConsulta } from './consulta-opciones';

export function ConsultaSelects<T extends DatosConsulta & { motivoConsulta: string }>({ data, setData, disabled }: {
  data: T;
  setData: Dispatch<SetStateAction<T>>;
  disabled?: boolean;
}) {
  const telefonica = esLlamada(data);
  const esInicial = data.tipoConsulta === consultaInicial;
  const guia = guiaConsulta(data.condicionConsulta);
  const soloRemota = telefonica || data.formaConsulta === 'Virtual';
  const tipoAtencion = tipoAtencionVisible(data);
  const aviso = telefonica
    ? 'La llamada telefónica se registra como virtual y de atención remota.'
    : soloRemota
      ? 'La modalidad virtual se registra como atención remota.'
      : requierePresencial(tipoAtencion) ? 'Este tipo de atención requiere modalidad presencial.' : '';

  const cambiar = (campo: keyof DatosConsulta) => (event: React.ChangeEvent<HTMLSelectElement>) => {
    const valor = event.target.value;
    setData((prev) => cambiarConsulta(prev, campo, valor));
  };

  return (
    <fieldset disabled={disabled} className="hce-grupo grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <legend className="hce-subtitulo flex items-center gap-2 px-1">
        <Stethoscope aria-hidden="true" size={16} /> Datos de la consulta
      </legend>
      <label className="hce-etiqueta">Tipo de consulta
        <select value={data.tipoConsulta} onChange={cambiar('tipoConsulta')} required>
          <option value="">Seleccionar</option>
          {tiposConsulta.map((tipo) => <option key={tipo}>{tipo}</option>)}
        </select>
      </label>
      <label className="hce-etiqueta">Condición de consulta
        <select value={data.condicionConsulta} onChange={cambiar('condicionConsulta')} required>
          <option value="" disabled={esInicial}>Seleccionar</option>
          <option disabled={requiereSubsecuente(data.tipoConsulta)}>Primera vez</option>
          <option disabled={esInicial}>Subsecuente</option>
        </select>
      </label>
      <label className="hce-etiqueta">Modalidad
        <select value={data.formaConsulta} onChange={cambiar('formaConsulta')} required disabled={telefonica && data.formaConsulta === 'Virtual'}>
          <option value="" disabled={telefonica || requierePresencial(tipoAtencion)}>Seleccionar</option>
          <option disabled={telefonica}>Presencial</option>
          <option>Virtual</option>
        </select>
      </label>
      <label className="hce-etiqueta">Tipo de atención
        <select value={tipoAtencion} onChange={cambiar('tipoAtencion')} required disabled={soloRemota && tipoAtencion === atencionRemota}>
          <option value="" disabled={soloRemota || data.formaConsulta === 'Presencial'}>Seleccionar</option>
          {tiposAtencion.map(({ value, label }) => <option key={value} value={value} disabled={soloRemota ? requierePresencial(value) : data.formaConsulta === 'Presencial' && value === atencionRemota}>{label}</option>)}
        </select>
      </label>
      <div role="status" className="col-span-full">
        {aviso && <p className="flex items-center gap-2 text-sm text-primary-900"><Info aria-hidden="true" size={16} className="shrink-0" />{aviso}</p>}
        {guia && (
          <dl className="mt-2 grid gap-x-4 gap-y-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm text-neutral-700 sm:grid-cols-2">
            <div><dt className="font-semibold">Propósito</dt><dd>{guia.proposito}</dd></div>
            <div><dt className="font-semibold">Diagnóstico</dt><dd>{guia.diagnostico}</dd></div>
            <div><dt className="font-semibold">Historia clínica</dt><dd>{guia.historia}</dd></div>
            <div><dt className="font-semibold">Tratamiento</dt><dd>{guia.tratamiento}</dd></div>
          </dl>
        )}
      </div>
      <div className="col-span-full">
        <FieldArea label="Motivo de consulta (obligatorio)" value={data.motivoConsulta}
          placeholder={guia?.motivo} disabled={disabled}
          onChange={(motivoConsulta) => setData((prev) => ({ ...prev, motivoConsulta }))} />
      </div>
    </fieldset>
  );
}
