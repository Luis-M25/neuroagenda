import type { DatosOcupacionales } from '@/lib/api/modulos-funcionales.api';
import { etiquetaOpcionFuncional } from './modulos-funcionales.helpers';

/** Une lo escrito con lo guardado como etiqueta en registros antiguos, sin repetir lo que dice lo mismo. */
function unir(valores: (string | null | undefined)[], excepto?: string) {
  const vistos = new Map<string, string>();
  for (const valor of valores) {
    const texto = valor?.trim();
    const clave = texto?.toLowerCase();
    if (texto && clave && clave !== excepto?.toLowerCase() && !vistos.has(clave)) vistos.set(clave, texto);
  }
  return [...vistos.values()].join(' · ');
}

export function EntradasOcupacionales({ entradas }: {
  entradas: { version: number; fecha: string | null; datos: DatosOcupacionales }[];
}) {
  if (!entradas.length) return <p className="text-sm text-neutral-600">No hay historial ocupacional publicado.</p>;

  return (
    <ul className="space-y-3">
      {entradas.map(({ version, fecha, datos }, indice) => {
        const nivel = datos.nivelAcademico ? etiquetaOpcionFuncional(datos.nivelAcademico) : '';
        const campos = [
          ['Historial ocupacional', datos.historialOcupacional],
          ['Perfil ocupacional', datos.perfilOcupacional],
          ['Ocupación', unir([...(datos.ocupacionEtiquetas ?? []).map(etiquetaOpcionFuncional), datos.ocupacionTexto])],
          ['Nivel académico', nivel],
          ['Escolaridad', unir([...(datos.escolaridadEtiquetas ?? []).map(etiquetaOpcionFuncional), datos.escolaridadTexto], nivel)],
          ['Personas de apoyo o cuidado', datos.responsables?.map((r) => [r.nombre, r.parentesco, r.contacto].filter(Boolean).join(' · ')).join('\n')],
        ];
        return (
          <li key={version} className="min-w-0">
            <h4 className="text-sm font-semibold text-primary-900">
              Registro {entradas.length - indice} · {fecha ? new Date(fecha).toLocaleString('es-EC', { timeZone: 'America/Guayaquil' }) : 'Sin fecha registrada'}
            </h4>
            <dl className="mt-1 divide-y divide-neutral-100 text-sm">
              {campos.filter(([, valor]) => valor).map(([campo, valor]) => (
                <div key={campo} className="py-1.5">
                  <dt className="font-semibold text-neutral-900">{campo}:</dt>
                  <dd className="ml-1 mt-0.5 whitespace-pre-wrap wrap-break-word border-l-2 border-primary-200 pl-3 text-neutral-700">{valor}</dd>
                </div>
              ))}
            </dl>
          </li>
        );
      })}
    </ul>
  );
}
