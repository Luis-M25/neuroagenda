import type { DatosOcupacionales } from '@/lib/api/modulos-funcionales.api';
import { etiquetaOpcionFuncional } from './modulos-funcionales.helpers';

/** Une lo escrito y las etiquetas sin repetir lo que dicen lo mismo. */
function unir(...valores: (string | null | undefined)[]) {
  const vistos = new Map<string, string>();
  for (const valor of valores) {
    const texto = valor?.trim();
    if (texto && !vistos.has(texto.toLowerCase())) vistos.set(texto.toLowerCase(), texto);
  }
  return [...vistos.values()].join(' · ');
}

export function EntradasOcupacionales({ entradas }: {
  entradas: { version: number; fecha: string | null; datos: DatosOcupacionales }[];
}) {
  if (!entradas.length) return <p className="text-sm text-neutral-600">Sin registros.</p>;

  return (
    <ul className="divide-y divide-neutral-200">
      {entradas.map(({ version, fecha, datos }, indice) => {
        const campos = [
          ['Trayectoria', datos.historialOcupacional],
          ['Perfil', datos.perfilOcupacional],
          ['Ocupación', unir(...(datos.ocupacionEtiquetas ?? []).map(etiquetaOpcionFuncional), datos.ocupacionTexto)],
          ['Escolaridad', unir(
            datos.nivelAcademico && etiquetaOpcionFuncional(datos.nivelAcademico),
            ...(datos.escolaridadEtiquetas ?? []).map(etiquetaOpcionFuncional),
            datos.escolaridadTexto,
          )],
          ['Apoyo o cuidado', datos.responsables?.map((r) => [r.nombre, r.parentesco, r.contacto].filter(Boolean).join(' · ')).join('\n')],
        ];
        return (
          <li key={version}>
            <details className="py-1.5">
              <summary className="cursor-pointer wrap-break-word text-sm font-medium">
                Registro {entradas.length - indice} · {fecha ? new Date(fecha).toLocaleString('es-EC', { timeZone: 'America/Guayaquil' }) : 'Sin fecha registrada'}
              </summary>
              <dl className="mt-1.5 space-y-1 text-sm">
                {campos.filter(([, valor]) => valor).map(([campo, valor]) => (
                  <div key={campo}><dt className="font-medium">{campo}</dt><dd className="whitespace-pre-wrap wrap-break-word text-neutral-700">{valor}</dd></div>
                ))}
              </dl>
            </details>
          </li>
        );
      })}
    </ul>
  );
}
