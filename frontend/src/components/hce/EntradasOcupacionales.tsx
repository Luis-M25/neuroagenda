import type { DatosOcupacionales } from '@/lib/api/modulos-funcionales.api';

export function EntradasOcupacionales({ entradas }: {
  entradas: { version: number; fecha: string | null; datos: DatosOcupacionales }[];
}) {
  if (!entradas.length) return <p className="text-sm text-neutral-600">Sin registros ocupacionales.</p>;

  return (
    <ul className="space-y-2">
      {entradas.map(({ version, fecha, datos }, indice) => {
        const campos = [
          ['Historial ocupacional', datos.historialOcupacional],
          ['Perfil ocupacional', datos.perfilOcupacional],
          ['Ocupación', datos.ocupacionTexto],
          ['Etiquetas de ocupación', datos.ocupacionEtiquetas?.join(', ')],
          ['Nivel académico', datos.nivelAcademico],
          ['Escolaridad', datos.escolaridadTexto],
          ['Etiquetas de escolaridad', datos.escolaridadEtiquetas?.join(', ')],
          ['Personas de apoyo o cuidado', datos.responsables?.map((r) => [r.nombre, r.parentesco, r.contacto].filter(Boolean).join(' · ')).join('\n')],
        ];
        return (
          <li key={version}>
            <details className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
              <summary className="cursor-pointer text-sm font-semibold">
                Registro {entradas.length - indice} · {fecha ? new Date(fecha).toLocaleString('es-EC', { timeZone: 'America/Guayaquil' }) : 'Sin fecha registrada'}
              </summary>
              <dl className="mt-3 space-y-2 text-sm">
                {campos.filter(([, valor]) => valor).map(([campo, valor]) => (
                  <div key={campo}><dt className="font-medium">{campo}</dt><dd className="whitespace-pre-wrap break-words text-neutral-700">{valor}</dd></div>
                ))}
              </dl>
            </details>
          </li>
        );
      })}
    </ul>
  );
}
