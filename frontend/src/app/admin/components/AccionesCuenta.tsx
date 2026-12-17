'use client';

import { type FormEvent, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CitasPendientesAlert } from '@/components/calendario/CitasPendientesAlert';
import { afectacion, useCitasPendientes } from '@/components/calendario/bloqueo/citas-pendientes';
import { hoy } from '../hooks/cambio-estado';
import { toast } from 'sonner';
import { useAuth } from '@/lib/auth-context';
import { usuariosApi } from '@/lib/api/usuarios.api';
import { CampoPasswordValidada, CampoValidado } from '@/components/validacion/CamposValidados';
import { errorPassword } from '@/components/validacion/reglas-validacion';
import { confirmar } from '@/components/ui/confirmar';
import { DialogoModal } from '@/components/ui/dialogo-modal';
import { Button } from '@/components/ui/button';
import { MasAccionesTabla, type OpcionAccion } from './MasAccionesTabla';

export function AccionesCuenta({ cuenta, nombre, onCambio, opciones = [] }: {
  cuenta: { id: string; email?: string; activo?: boolean; rol?: string; especialista?: object };
  nombre: string;
  onCambio: (id: string, activo: boolean) => void;
  opciones?: OpcionAccion[];
}) {
  const { user } = useAuth();
  const [restablecer, setRestablecer] = useState(false);
  const [cambiando, setCambiando] = useState(false);
  const enCurso = useRef(false);
  const citas = useCitasPendientes();
  const puedeGestionar = !!user && (
    user.rol === 'ADMIN' || user.rol === 'ADMISION_PRINCIPAL' || user.roles?.includes('ADMIN')
  ) && user.id !== cuenta.id && !['ADMIN', 'ADMISION_PRINCIPAL'].includes(cuenta.rol ?? '');
  const etiqueta = cuenta.activo === false ? 'Activar cuenta' : 'Desactivar cuenta';

  async function cambiar() {
    if (enCurso.current) return;
    enCurso.current = true;
    const activar = cuenta.activo === false;
    try {
      if (!await confirmar({
        titulo: `¿${etiqueta} de ${nombre}?`,
        mensaje: activar ? 'Podrá iniciar sesión de nuevo.' : 'Se cerrarán sus sesiones y ya no podrá iniciar sesión.',
        confirmar: activar ? 'Activar' : 'Desactivar',
        peligro: !activar,
      })) return;
      setCambiando(true);
      const especialistaId = (cuenta.especialista as { id?: string } | undefined)?.id;
      // Desactivar a un especialista con citas abre el diálogo para cancelarlas o reagendarlas.
      await citas.intentar({
        accion: 'desactivar',
        motivo: '',
        afecta: afectacion(especialistaId ? [especialistaId] : null, hoy()),
        enviar: async (resolucion) => {
          const resultado = await usuariosApi.cambiarEstado(cuenta.id, activar, resolucion);
          onCambio(resultado.id, resultado.activo);
          toast.success(activar ? 'Cuenta activada' : 'Cuenta desactivada');
        },
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo actualizar la cuenta');
    } finally {
      enCurso.current = false;
      setCambiando(false);
    }
  }

  const acciones = puedeGestionar && !cambiando ? [
    ...opciones,
    { etiqueta: 'Restablecer contraseña', onClick: () => setRestablecer(true) },
    { etiqueta, onClick: cambiar, peligrosa: cuenta.activo !== false },
  ] : opciones;

  return (
    <>
      <MasAccionesTabla opciones={acciones} />
      {citas.pendiente && createPortal(<CitasPendientesAlert control={citas} />, document.body)}
      {cambiando && <span role="status" className="text-xs text-neutral-600">Actualizando cuenta…</span>}
      {restablecer && <RestablecerPassword cuentaId={cuenta.id} nombre={nombre} email={cuenta.email}
        onClose={() => setRestablecer(false)} />}
    </>
  );
}

function RestablecerPassword({ cuentaId, nombre, email, onClose }: {
  cuentaId: string; nombre: string; email?: string; onClose: () => void;
}) {
  const id = useId();
  const [password, setPassword] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [error, setError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [tocados, setTocados] = useState({ password: false, confirmacion: false });
  const enviando = useRef(false);

  const errorClave = errorPassword(password)
    || (new TextEncoder().encode(password).length > 72 ? 'La contraseña supera el límite de 72 bytes.' : '');
  let errorConfirmacion = '';
  if (!confirmacion) errorConfirmacion = 'Confirme la contraseña.';
  else if (confirmacion !== password) errorConfirmacion = 'Las contraseñas no coinciden.';
  // Mientras la confirmación va bien encaminada no se marca como error.
  const confirmacionDifiere = !!confirmacion && !!errorConfirmacion
    && (!password.startsWith(confirmacion) || confirmacion.length >= password.length);

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enviando.current) return;
    setTocados({ password: true, confirmacion: true });
    if (errorClave || errorConfirmacion) return;

    enviando.current = true;
    setGuardando(true);
    setError('');
    try {
      await usuariosApi.restablecerPassword(cuentaId, password);
      toast.success('Contraseña restablecida. Las sesiones anteriores se cerraron.');
      onClose();
    } catch (motivo) {
      setError(motivo instanceof Error ? motivo.message : 'No se pudo restablecer la contraseña');
    } finally {
      enviando.current = false;
      setGuardando(false);
    }
  }

  return (
    <DialogoModal tituloId={`${id}-titulo`} onClose={() => { if (!enviando.current) onClose(); }} className="max-w-md">
      <form className="space-y-4 p-5" onSubmit={guardar}>
        <h2 id={`${id}-titulo`} className="text-lg font-semibold">Restablecer contraseña</h2>
        <p className="text-sm text-neutral-700">
          Cuenta de <strong>{nombre}</strong>{email && ` (${email})`}. Se cerrarán sus sesiones actuales.
        </p>
        <CampoPasswordValidada label="Nueva contraseña" name="nueva-password" autoFocus disabled={guardando}
          value={password} error={errorClave} tocado={tocados.password}
          onChange={(e) => { setPassword(e.target.value); setError(''); }}
          onBlur={() => setTocados((actual) => ({ ...actual, password: true }))} />
        <CampoValidado label="Confirmar contraseña" name="confirmar-password" type="password" autoComplete="new-password"
          disabled={guardando} value={confirmacion} error={errorConfirmacion} tocado={tocados.confirmacion}
          mostrarError={confirmacionDifiere || (tocados.confirmacion && !!errorConfirmacion)}
          estado={confirmacion && !errorConfirmacion ? 'Las contraseñas coinciden.' : ''} exito={!!confirmacion && !errorConfirmacion}
          onChange={(e) => { setConfirmacion(e.target.value); setError(''); }}
          onBlur={() => setTocados((actual) => ({ ...actual, confirmacion: true }))} />
        {error && <p role="alert" className="text-sm text-danger-700">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" disabled={guardando} onClick={onClose}>Cancelar</Button>
          <Button type="submit" loading={guardando}>Restablecer</Button>
        </div>
      </form>
    </DialogoModal>
  );
}
