'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { Pencil, Plus, UserRoundMinus } from 'lucide-react';
import { toast } from 'sonner';
import { useCarga } from '@/hooks/useCarga';
import { pasantesApi, type DatosPasante, type Pasante } from '@/lib/api/pasantes.api';
import { CampoIdentificacionValidada } from '@/components/validacion/CamposValidados';
import { evaluarIdentificacion } from '@/components/validacion/reglas-validacion';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { DialogoModal } from '@/components/ui/dialogo-modal';
import { confirmar } from '@/components/ui/confirmar';
import { apellidosDeRegistro, formatearNombrePropio, nombreVisible, nombresDeRegistro } from '@/lib/nombres-persona';

const vacio: DatosPasante = { nombres: '', apellidos: '', tipoIdentificacion: 'CEDULA', numeroIdentificacion: '' };

export function GestionPasantes({ especialistaId, habilitado }: { especialistaId: string; habilitado: boolean }) {
  const { datos: pasantes = [], cargando, error, recargar } = useCarga(especialistaId,
    (signal) => pasantesApi.listar(especialistaId, signal));
  const [editor, setEditor] = useState<{ pasante?: Pasante } | null>(null);
  const [desactivando, setDesactivando] = useState(false);
  const desactivacionEnCurso = useRef(false);

  async function desactivar(pasante: Pasante) {
    if (desactivacionEnCurso.current) return;
    desactivacionEnCurso.current = true;
    try {
      const aceptado = await confirmar({
        titulo: `¿Desactivar a ${nombreVisible(pasante)}?`,
        mensaje: 'Ya no aparecerá para nuevas citas. Se conservarán sus citas registradas.',
        confirmar: 'Desactivar',
        peligro: true,
      });
      if (!aceptado) return;
      setDesactivando(true);
      await pasantesApi.desactivar(pasante.id);
      toast.success('Pasante desactivado');
      recargar();
    } catch (motivo) {
      toast.error(motivo instanceof Error ? motivo.message : 'No se pudo desactivar al pasante');
    } finally {
      setDesactivando(false);
      desactivacionEnCurso.current = false;
    }
  }

  return (
    <Card className="space-y-3 p-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-neutral-900">Pasantes</h2>
          <p className="mt-1 text-sm text-neutral-600">
            {habilitado ? 'Los pasantes activos se pueden seleccionar al agendar.' : 'Este especialista no tiene habilitada la asignación de citas a pasantes.'}
          </p>
        </div>
        {habilitado && <Button type="button" icon={<Plus size={16} />} onClick={() => setEditor({})}>Agregar pasante</Button>}
      </header>
      {cargando ? <p role="status" className="text-sm text-neutral-600">Cargando pasantes…</p>
        : error ? (
          <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-sm text-danger-700">{error.message}</p>
            <Button size="sm" variant="outline" onClick={recargar}>Reintentar</Button>
          </div>
        ) : pasantes.length === 0 ? <p className="text-sm text-neutral-600">No hay pasantes activos.</p>
          : (
            <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200">
              {pasantes.map((pasante) => {
                const nombre = nombreVisible(pasante);
                return (
                  <li key={pasante.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                    <div>
                      <p className="font-medium text-neutral-900">{nombre}</p>
                      <p className="text-sm text-neutral-600">
                        {pasante.tipoIdentificacion === 'CEDULA' ? 'Cédula' : 'Pasaporte'} · {pasante.numeroIdentificacion}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" aria-label={`Editar a ${nombre}`} icon={<Pencil size={14} />}
                        disabled={desactivando} onClick={() => setEditor({ pasante })}>Editar</Button>
                      <Button size="sm" variant="outline" aria-label={`Desactivar a ${nombre}`} icon={<UserRoundMinus size={14} />}
                        disabled={desactivando} onClick={() => desactivar(pasante)}>Desactivar</Button>
                        <BotonRegistro entidad="Pasante" id={pasante.id} titulo={`pasante ${nombre}`} datos={pasante} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
      {editor && <PasanteDialogo especialistaId={especialistaId} pasante={editor.pasante}
        onClose={() => setEditor(null)} onSaved={() => { setEditor(null); recargar(); }} />}
    </Card>
  );
}

function PasanteDialogo({ especialistaId, pasante, onClose, onSaved }: {
  especialistaId: string;
  pasante?: Pasante;
  onClose: () => void;
  onSaved: () => void;
}) {
  const titulo = useId();
  const [datos, setDatos] = useState<DatosPasante>(() => pasante ? {
    nombres: nombresDeRegistro(pasante).nombres, apellidos: apellidosDeRegistro(pasante).apellidos, tipoIdentificacion: pasante.tipoIdentificacion,
    numeroIdentificacion: pasante.numeroIdentificacion,
  } : vacio);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [idTocado, setIdTocado] = useState(false);
  const enviando = useRef(false);

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando.current) return;
    setIdTocado(true);
    const limpio = {
      ...datos, nombres: formatearNombrePropio(datos.nombres), apellidos: formatearNombrePropio(datos.apellidos),
      numeroIdentificacion: datos.numeroIdentificacion.trim(),
    };
    if (!limpio.nombres || !limpio.apellidos) {
      setError('Complete los nombres y los apellidos.');
      return;
    }
    // El motivo ya se muestra bajo el campo.
    if (evaluarIdentificacion(limpio.tipoIdentificacion, limpio.numeroIdentificacion).estado !== 'valida') return;
    enviando.current = true;
    setGuardando(true);
    setError('');
    try {
      if (pasante) await pasantesApi.editar(pasante.id, limpio);
      else await pasantesApi.crear(especialistaId, limpio);
      toast.success(pasante ? 'Pasante actualizado' : 'Pasante registrado');
      onSaved();
    } catch (motivo) {
      setError(motivo instanceof Error ? motivo.message : 'No se pudo guardar al pasante');
    } finally {
      enviando.current = false;
      setGuardando(false);
    }
  }

  return (
    <DialogoModal tituloId={titulo} onClose={() => { if (!enviando.current) onClose(); }} className="max-w-lg">
      <form className="space-y-4 p-5" onSubmit={guardar}>
        <h2 id={titulo} className="text-lg font-semibold">{pasante ? 'Editar pasante' : 'Agregar pasante'}</h2>
        <fieldset disabled={guardando} className="grid min-w-0 gap-3 sm:grid-cols-2">
          <Input label="Nombres" value={datos.nombres} maxLength={120} required autoFocus
            onChange={(e) => setDatos({ ...datos, nombres: e.target.value })} />
          <Input label="Apellidos" value={datos.apellidos} maxLength={120} required
            onChange={(e) => setDatos({ ...datos, apellidos: e.target.value })} />
          <label className="flex flex-col gap-1 text-sm font-medium text-neutral-800">
            Tipo de identificación
            <select className="min-h-10 rounded-lg border border-neutral-300 bg-white px-3 focus-visible:ring-2 focus-visible:ring-primary-500"
              value={datos.tipoIdentificacion}
              onChange={(e) => setDatos({ ...datos, tipoIdentificacion: e.target.value === 'CEDULA' ? 'CEDULA' : 'PASAPORTE' })}>
              <option value="CEDULA">Cédula</option>
              <option value="PASAPORTE">Pasaporte</option>
            </select>
          </label>
          <CampoIdentificacionValidada label="Número de identificación" name="numeroIdentificacion"
            tipo={datos.tipoIdentificacion} value={datos.numeroIdentificacion} tocado={idTocado}
            maxLength={datos.tipoIdentificacion === 'CEDULA' ? 10 : 20}
            onChange={(e) => { setDatos({ ...datos, numeroIdentificacion: e.target.value }); setError(''); }}
            onBlur={() => setIdTocado(true)} />
        </fieldset>
        {error && <p role="alert" className="text-sm text-danger-700">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" disabled={guardando} onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={guardando}>Guardar pasante</Button>
        </div>
      </form>
    </DialogoModal>
  );
}
