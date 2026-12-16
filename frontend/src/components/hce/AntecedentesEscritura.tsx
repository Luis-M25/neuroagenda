'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { TextoArea } from '@/components/forms/CampoConContador';
import { apiClient } from '@/lib/api/client';
import { SeccionHce } from './SeccionHce';
import { PanelAntecedentes, SeccionesAntecedentes, seccionesAntecedentes, type BloqueAntecedentes } from './SeccionesAntecedentes';

type Datos = Record<string, string>;
type Bloque = BloqueAntecedentes;
type Registro = { limite: number; bloques: Bloque[]; datos: Datos };
type Campo = [clave: string, etiqueta: string];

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

  function perdidaVisual(clave: string, dispositivos?: Campo) {
    const vocales = obtenerBloque(registro, 'vocales');
    const registroPrevio = registro.datos[clave];
    return (
      <SeccionHce key={clave} titulo="Historial de pérdida visual y/o auditiva" subseccion="h6">
        <div className="space-y-2">
          {registroPrevio?.trim() && (
            <p className="whitespace-pre-wrap wrap-break-word text-sm text-neutral-700">
              <span className="font-semibold">Registro previo:</span> {registroPrevio}
            </p>
          )}
          {dispositivos && linea(dispositivos)}
          {vocales && <SeccionHce titulo={vocales.titulo} subseccion="h6">
            {Object.entries(vocales.campos).map(([clave, etiqueta]) => {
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
          </SeccionHce>}
        </div>
      </SeccionHce>
    );
  }

  function campos(bloque: Bloque) {
    const entradas = Object.entries(bloque.campos);
    const entradaDispositivos = entradas.find(([clave]) => clave === 'dispositivos');
    return entradas.map((campo) => {
      const [clave] = campo;
      if (clave === 'estructuraDinamicaFamiliar' || clave === 'dispositivos') return null;
      if (clave === 'perdidaVisualAuditiva') return perdidaVisual(clave, entradaDispositivos);
      if (clave === 'historialPerdidaVisualAuditiva') return datos[clave] && (
        <p key={clave} className="whitespace-pre-wrap wrap-break-word text-sm">
          <strong>{campo[1]}:</strong> {datos[clave]}
        </p>
      );
      if (clave === 'hitoMotorGrueso') return (
        <SeccionHce key={clave} titulo="Edad de alcance de logros referenciales" subseccion="h6">
          <fieldset aria-label="Edad de alcance de logros referenciales" className="space-y-1">
            {Array.from(hitos).filter(([id]) => Object.hasOwn(bloque.campos, id)).map((hito) => linea(hito))}
          </fieldset>
        </SeccionHce>
      );
      return hitos.has(clave) ? null : linea(campo);
    });
  }

  const seccion = seccionesAntecedentes[indice];
  return (
    <div className="space-y-4">
      <SeccionesAntecedentes etiqueta="Secciones de antecedentes de escritura" indice={indice} seleccionar={setIndice} />
      <p className="text-sm text-neutral-600">
        {editable ? 'Puede guardar y volver a editar el borrador. Aparecerá en Visualización al firmar la consulta.' : 'Esta consulta está en modo de solo lectura.'}
      </p>
      <PanelAntecedentes titulo={seccion.titulo}>
        <fieldset disabled={guardando} className="min-w-0 space-y-3">
          {seccion.modulos.map((modulo) => {
            const bloque = obtenerBloque(registro, modulo);
            if (!bloque) return null;
            return (
              <SeccionHce key={modulo} titulo={bloque.titulo} subseccion="h5">
                {campos(bloque)}
              </SeccionHce>
            );
          })}
          {editable && <Button type="button" onClick={enviar} disabled={!hayCambios || guardando} loading={guardando}>Guardar antecedentes</Button>}
        </fieldset>
      </PanelAntecedentes>
    </div>
  );
}
