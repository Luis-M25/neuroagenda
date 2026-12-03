'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { TextoArea } from '@/components/forms/CampoConContador';
import { apiClient } from '@/lib/api/client';

type Datos = Record<string, string>;
export type BloqueAntecedentes = { modulo: string; titulo: string; campos: Datos };
type Bloque = BloqueAntecedentes;
type Registro = { limite: number; bloques: Bloque[]; datos: Datos };
type Campo = [clave: string, etiqueta: string];

export const seccionesAntecedentes = [
  { titulo: 'Antecedentes Patológicos Personales', modulos: ['medicos', 'psiquiatrico'] },
  { titulo: 'Antecedentes Patológicos Familiares', modulos: ['patologicos_familiares'] },
  { titulo: 'Historia Personal', modulos: ['prenatal', 'perinatal', 'postnatal', 'educativo', 'vocacional'] },
  { titulo: 'Historia Familiar', modulos: ['familiar'] },
];

function obtenerBloque(registro: Pick<Registro, 'bloques'>, modulo: string) {
  return registro.bloques.find((bloque) => bloque.modulo === `evaluacion_especializada_${modulo}`);
}

export function useAntecedentesEspecializados(consultaId?: string | null) {
  const ruta = consultaId ? `/hce/consulta/${encodeURIComponent(consultaId)}/evaluacion-especializada` : '';
  const [resultado, setResultado] = useState<{ ruta: string; registro: Registro | null }>();
  const [intento, setIntento] = useState(0);
  const actual = resultado?.ruta === ruta ? resultado : undefined;

  useEffect(() => {
    if (!ruta) return;
    const controller = new AbortController();
    apiClient<Registro>(ruta, { signal: controller.signal, cache: 'no-store' })
      .then((registro) => { if (!controller.signal.aborted) setResultado({ ruta, registro }); })
      .catch(() => { if (!controller.signal.aborted) setResultado({ ruta, registro: null }); });
    return () => controller.abort();
  }, [ruta, intento]);

  return {
    registro: actual?.registro,
    error: actual?.registro === null,
    reintentar: () => { setResultado(undefined); setIntento((valor) => valor + 1); },
    async guardar(cambios: Datos) {
      const datos = await apiClient<Datos>(ruta, { method: 'PATCH', body: JSON.stringify(cambios) });
      setResultado((previo) => previo?.ruta === ruta && previo.registro
        ? { ruta, registro: { ...previo.registro, datos } } : previo);
    },
  };
}

const PRESENTE = 'Sí';
const hitos = new Map([
  ['hitoMotorGrueso', 'Motor grueso'], ['hitoMotorFino', 'Motor fino'],
  ['hitoLenguaje', 'Lenguaje'], ['hitoSocial', 'Social'], ['hitoCognitivo', 'Cognitivo'],
]);

export function AntecedentesEscritura({ consultaId, editable, estado }: {
  consultaId?: string | null;
  editable: boolean;
  estado: ReturnType<typeof useAntecedentesEspecializados>;
}) {
  if (!consultaId) return <p className="text-sm text-neutral-600">Inicie la atención para registrar los antecedentes.</p>;
  if (estado.error) return (
    <div className="space-y-2">
      <p role="alert">No se pudieron cargar los antecedentes.</p>
      <Button type="button" variant="outline" onClick={estado.reintentar}>Reintentar</Button>
    </div>
  );
  if (!estado.registro) return <p role="status" className="text-sm text-neutral-600">Cargando antecedentes…</p>;
  return <Formulario key={consultaId} registro={estado.registro} editable={editable} guardar={estado.guardar} />;
}

function Formulario({ registro, editable, guardar }: {
  registro: Registro;
  editable: boolean;
  guardar: (cambios: Datos) => Promise<void>;
}) {
  const [indice, setIndice] = useState(0);
  const [cambios, setCambios] = useState<Datos>({});
  const [guardando, setGuardando] = useState(false);
  const datos = { ...registro.datos, ...cambios };
  const modificar = (clave: string, texto: string) => setCambios((previo) => ({ ...previo, [clave]: texto }));
  const hayCambios = Object.keys(cambios).length > 0;

  async function enviar() {
    if (!editable || guardando || !hayCambios) return;
    setGuardando(true);
    try {
      await guardar(cambios);
      setCambios({});
      toast.success('Antecedentes guardados');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudieron guardar los antecedentes');
    } finally {
      setGuardando(false);
    }
  }

  function linea([clave, etiqueta]: Campo, vocal = false) {
    const texto = datos[clave] ?? '';
    return (
      <label key={clave} className="hce-textos-compactos hce-linea-texto">
        <span>{etiqueta}:</span>
        <TextoArea rows={1} maxLength={registro.limite} readOnly={!editable}
          value={vocal && texto === PRESENTE ? '' : texto}
          onChange={(evento) => modificar(clave, vocal && !evento.target.value.trim() ? PRESENTE : evento.target.value)} />
      </label>
    );
  }

  function perdidaVisual(campo: Campo, dispositivos?: Campo) {
    const vocales = Object.entries(obtenerBloque(registro, 'vocales')?.campos ?? {});
    return (
      <div key={campo[0]} className="space-y-1">
        {linea([campo[0], 'Historial de pérdida visual y/o auditiva'])}
        <div className="space-y-1 border-l border-neutral-200 pl-3">
          {dispositivos && linea(dispositivos)}
          <fieldset className="space-y-1">
            <legend className="text-sm font-semibold">Antecedentes vocales</legend>
            {vocales.map(([clave, etiqueta]) => {
              if (clave === 'antecedentesVocales') return linea([clave, 'Otros síntomas vocales']);
              const seleccionado = !!datos[clave];
              return (
                <div key={clave}>
                  <label className="flex w-fit items-center gap-2 py-1 text-sm">
                    <input type="checkbox" checked={seleccionado} disabled={!editable}
                      onChange={(evento) => modificar(clave, evento.target.checked ? PRESENTE : '')} />
                    {etiqueta}
                  </label>
                  {seleccionado && <div className="pl-5">{linea([clave, `Detalle de ${etiqueta.toLowerCase()}`], true)}</div>}
                </div>
              );
            })}
          </fieldset>
        </div>
      </div>
    );
  }

  function campos(bloque: Bloque) {
    const entradas = Object.entries(bloque.campos);
    const entradaDispositivos = entradas.find(([clave]) => clave === 'dispositivos');
    return entradas.map((campo) => {
      const [clave] = campo;
      if (clave === 'estructuraDinamicaFamiliar' || clave === 'dispositivos') return null;
      if (clave === 'perdidaVisualAuditiva') return perdidaVisual(campo, entradaDispositivos);
      if (clave === 'hitoMotorGrueso') return (
        <fieldset className="space-y-1 border-l border-neutral-200 pl-3" key={clave}>
          <legend className="text-sm font-semibold">Edad de alcance de logros referenciales</legend>
          {Array.from(hitos).filter(([id]) => Object.hasOwn(bloque.campos, id)).map((hito) => linea(hito))}
        </fieldset>
      );
      return hitos.has(clave) ? null : linea(campo);
    });
  }

  const seccion = seccionesAntecedentes[indice];
  return (
    <div className="space-y-4">
      <nav aria-label="Secciones de antecedentes" className="flex flex-wrap gap-1 rounded-xl bg-neutral-100 p-1">
        {seccionesAntecedentes.map(({ titulo }, posicion) => (
          <Button key={titulo} type="button" size="sm" variant={posicion === indice ? 'primary' : 'ghost'}
            aria-pressed={posicion === indice} onClick={() => setIndice(posicion)}>{titulo}</Button>
        ))}
      </nav>
      <p className="text-sm text-neutral-600">
        {editable ? 'Puedes guardar y volver a editar el borrador. Aparecerá en Visualización al firmar la consulta.' : 'Esta consulta está en modo de solo lectura.'}
      </p>
      <fieldset disabled={guardando || !editable} className="min-w-0 space-y-4">
        <legend className="font-semibold">{seccion.titulo}</legend>
        {seccion.modulos.map((modulo) => {
          const bloque = obtenerBloque(registro, modulo);
          if (!bloque) return null;
          return (
            <div key={modulo}>
              {seccion.modulos.length > 1 && <h4 className="text-sm font-semibold text-neutral-900">{bloque.titulo}</h4>}
              {campos(bloque)}
            </div>
          );
        })}
        {editable && <Button type="button" onClick={enviar} disabled={!hayCambios || guardando} loading={guardando}>Guardar antecedentes</Button>}
      </fieldset>
    </div>
  );
}
