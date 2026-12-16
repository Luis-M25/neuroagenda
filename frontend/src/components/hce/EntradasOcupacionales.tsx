import type { DatosOcupacionales } from '@/lib/api/modulos-funcionales.api';
import { etiquetaOpcionFuncional } from './modulos-funcionales.helpers';

export function EntradasOcupacionales({ entradas }: {
  entradas: { version: number; fecha: string | null; datos: DatosOcupacionales }[];
}) {
  if (!entradas.length) return <p className="text-sm text-neutral-600">Sin registros ocupacionales.</p>;

  return (
    <ul className="divide-y divide-neutral-200">
      {entradas.map(({ version, fecha, datos }, indice) => {
        const campos = [
          ['Historial ocupacional', datos.historialOcupacional],
          ['Perfil ocupacional', datos.perfilOcupacional],
          ['Ocupación', datos.ocupacionTexto],
          ['Etiquetas de ocupación', datos.ocupacionEtiquetas?.map(etiquetaOpcionFuncional).join(', ')],
          ['Nivel académico', datos.nivelAcademico && etiquetaOpcionFuncional(datos.nivelAcademico)],
          ['Escolaridad', datos.escolaridadTexto],
          ['Etiquetas de escolaridad', datos.escolaridadEtiquetas?.map(etiquetaOpcionFuncional).join(', ')],
          ['Personas de apoyo o cuidado', datos.responsables?.map((r) => [r.nombre, r.parentesco, r.contacto].filter(Boolean).join(' · ')).join('\n')],
        ];
        return (
          <li key={version}>
            <details className="py-1.5">
              <summary className="cursor-pointer wrap-break-word text-sm font-semibold">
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
