'use client';

import { useEffect, useRef, useState } from 'react';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { TextoInput } from '@/components/forms/CampoConContador';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/lib/api/client';

type Habito = {
  id: string;
  tipo: string;
  afirmativo: boolean;
  cantidad?: string | null;
  desde?: string | null;
  observacion?: string | null;
};

const nombresAnteriores: Record<string, string> = {
  TABACO: 'Tabaco',
  ALCOHOL: 'Alcohol',
  DROGAS: 'Drogas',
  EJERCICIO: 'Ejercicio',
  SUENO: 'Sueño',
  ALIMENTACION: 'Alimentación',
  OTRO: 'Otro',
};

export default function TabHabitos({ pacienteId, editable }: { pacienteId: string | null; editable: boolean }) {
  if (!pacienteId) return null;
  return <HabitosPaciente key={pacienteId} pacienteId={pacienteId} editable={editable} />;
}

function HabitosPaciente({ pacienteId, editable }: { pacienteId: string; editable: boolean }) {
  const ruta = `/hce/paciente/${pacienteId}/habitos`;
  const [habitos, setHabitos] = useState<Habito[]>([]);
  const [filas, setFilas] = useState([{ id: 0, texto: '' }]);
  const siguienteId = useRef(1);
  const guardando = useRef(false);
  const [saving, setSaving] = useState(false);
  const [carga, setCarga] = useState<'cargando' | 'lista' | 'error'>('cargando');
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    const controlador = new AbortController();
    apiClient<Habito[]>(ruta, { signal: controlador.signal })
      .then((datos) => {
        if (controlador.signal.aborted) return;
        setHabitos(datos);
        setCarga('lista');
      })
      .catch(() => { if (!controlador.signal.aborted) setCarga('error'); });
    return () => controlador.abort();
  }, [ruta, intento]);

  function nuevaFila() {
    return { id: siguienteId.current++, texto: '' };
  }

  async function guardar() {
    const pendientes = filas.filter(({ texto }) => texto.trim());
    if (!editable || guardando.current || pendientes.length === 0) return;
    guardando.current = true;
    setSaving(true);
    try {
      for (const fila of pendientes) {
        const habito = await apiClient<Habito>(ruta, {
          method: 'POST',
          body: JSON.stringify({ tipo: fila.texto.trim(), afirmativo: true }),
        });
        setHabitos((prev) => [habito, ...prev]);
        setFilas((prev) => prev.filter(({ id }) => id !== fila.id));
      }
      setFilas([nuevaFila()]);
      toast.success('Hábitos guardados');
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : 'No se pudieron guardar los hábitos';
      toast.error(mensaje);
    } finally {
      guardando.current = false;
      setSaving(false);
    }
  }

  return (
    <div className="hce-lista-texto space-y-2">
      {carga === 'cargando' && <p role="status" className="text-sm text-neutral-600">Cargando hábitos…</p>}
      {carga === 'error' && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <p role="alert">No se pudieron cargar los hábitos.</p>
          <Button type="button" size="sm" variant="outline" onClick={() => { setCarga('cargando'); setIntento((prev) => prev + 1); }}>Reintentar</Button>
        </div>
      )}
      {carga === 'lista' && habitos.length === 0 && <p className="text-sm text-neutral-600">Sin hábitos registrados.</p>}
      {habitos.length > 0 && (
        <ul className="divide-y divide-neutral-200">
          {habitos.map((habito) => (
            <li key={habito.id} className="wrap-break-word py-1.5 text-sm">
              <p className="font-medium">{Object.hasOwn(nombresAnteriores, habito.tipo) ? nombresAnteriores[habito.tipo] : habito.tipo}</p>
              <BotonRegistro entidad="Habito" id={habito.id} titulo={`hábito ${habito.tipo}`} datos={habito} />
              {(habito.afirmativo === false || habito.cantidad || habito.desde || habito.observacion) && (
                <p className="whitespace-pre-wrap text-neutral-700">
                  {[habito.afirmativo === false ? 'No' : '', habito.cantidad, habito.desde && `Desde ${habito.desde}`, habito.observacion]
                    .filter(Boolean).join(' · ')}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {editable && carga === 'lista' && (
        <form onSubmit={(event) => { event.preventDefault(); void guardar(); }} className="space-y-1.5">
          {filas.map((fila, indice) => {
            const letra = String.fromCharCode(65 + indice);
            return (
              <div key={fila.id} className="flex items-start gap-2">
                <label className="flex min-w-0 flex-1 items-start gap-2">
                  <span className="w-6 shrink-0 pt-1.5 text-sm font-semibold text-primary-800"><span className="sr-only">Hábito </span>{letra})</span>
                  <TextoInput value={fila.texto} disabled={saving} placeholder="Ej.: Camina 30 minutos al día" maxLength={500}
                    className="min-w-0 flex-1"
                    onChange={(event) => {
                      const texto = event.target.value;
                      setFilas((prev) => prev.map((actual) => actual.id === fila.id ? { ...actual, texto } : actual));
                    }} />
                </label>
                {filas.length > 1 && (
                  <Button type="button" variant="ghost" size="sm" aria-label={`Quitar fila ${letra}`} disabled={saving}
                    className="min-h-9 min-w-9 px-2" onClick={() => setFilas((prev) => prev.filter(({ id }) => id !== fila.id))}>
                    <Trash2 size={16} aria-hidden="true" />
                  </Button>
                )}
              </div>
            );
          })}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" disabled={saving || filas.length >= 26} icon={<Plus size={14} aria-hidden="true" />}
              onClick={() => { const fila = nuevaFila(); setFilas((prev) => [...prev, fila]); }}>Agregar fila</Button>
            <Button type="submit" size="sm" loading={saving} disabled={!filas.some(({ texto }) => texto.trim())}>
              {saving ? 'Guardando…' : 'Guardar hábitos'}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
