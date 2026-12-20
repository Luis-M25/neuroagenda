export interface VersionEnfermedadActual {
  id: string;
  texto: string;
  reemplazadaEn: string;
}

const formatoFecha = new Intl.DateTimeFormat('es-EC', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Guayaquil',
});

export function HistorialEnfermedadActual({ versiones, heredada }: {
  versiones: VersionEnfermedadActual[];
  heredada: boolean;
}) {
  return (
    <>
      {heredada && <p className="text-sm text-neutral-600">Traída de una consulta anterior. Se guardará con esta cita.</p>}
      {versiones.length > 0 && (
        <details className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-sm text-neutral-800">
          <summary className="cursor-pointer font-semibold">Historial de enfermedad actual ({versiones.length})</summary>
          <ol className="mt-3 space-y-3">
            {versiones.map(({ id, texto, reemplazadaEn }) => (
              <li key={id} className="rounded-lg border border-neutral-200 bg-white p-3">
                <p className="mb-1 text-xs text-neutral-600">
                  Reemplazada el <time dateTime={reemplazadaEn}>{formatoFecha.format(new Date(reemplazadaEn))}</time>
                </p>
                <p className="whitespace-pre-wrap wrap-break-word">{texto}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
    </>
  );
}
