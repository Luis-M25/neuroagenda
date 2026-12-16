'use client';

import { forwardRef, useEffect, useId, useRef, useState, type ComponentPropsWithoutRef, type Ref } from 'react';
import { admiteContador, limiteTexto } from './limites-texto';

type TextoInputProps = ComponentPropsWithoutRef<'input'>;
type TextoAreaProps = ComponentPropsWithoutRef<'textarea'>;
type Control = HTMLInputElement | HTMLTextAreaElement;

function asignarRef<T>(ref: Ref<T>, elemento: T | null) {
  if (typeof ref === 'function') ref(elemento);
  else if (ref) (ref as { current: T | null }).current = elemento;
}

function useContador(props: TextoInputProps | TextoAreaProps, maximo: number, visible: boolean) {
  const id = useId();
  const nodo = useRef<Control | null>(null);
  const [longitudLocal, setLongitudLocal] = useState(() => String(props.defaultValue ?? '').length);
  const longitud = props.value == null ? longitudLocal : String(props.value).length;
  const descritoPor = visible ? [props['aria-describedby'], id].filter(Boolean).join(' ') : props['aria-describedby'];
  const controlado = props.value != null;
  useEffect(() => {
    const form = nodo.current?.form;
    if (!visible || controlado || !form) return;
    const alRestablecer = () => queueMicrotask(() => setLongitudLocal(nodo.current?.value.length ?? 0));
    form.addEventListener('reset', alRestablecer);
    return () => form.removeEventListener('reset', alRestablecer);
  }, [controlado, visible]);

  return { id, longitud, maximo, descritoPor, nodo, setLongitudLocal };
}

/**
 * En campos de una línea el contador visible aparece solo cerca del límite (80 %), para no
 * descuadrar filas de filtros y botones; en áreas de texto se ve siempre. El lector de pantalla lo anuncia siempre.
 */
function Contador({ id, longitud, maximo, siempre = false }: { id: string; longitud: number; maximo: number; siempre?: boolean }) {
  const mostrar = siempre || longitud >= maximo * 0.8;
  return (
    <>
      {mostrar && <span aria-hidden="true" className={`campo-texto-contador ${longitud > maximo ? 'text-danger-700' : 'text-neutral-600'}`}>{longitud}/{maximo}</span>}
      <span id={id} hidden>{longitud} de {maximo} caracteres</span>
    </>
  );
}

function distribuirClases(className = '') {
  const clases = className.split(/\s+/).filter(Boolean);
  const exteriores = clases.filter((clase) => /(?:^|:)(?:w-|min-w-|max-w-|flex-1$|flex-auto$|flex-none$|flex-\[|grow|shrink|basis-|col-span-|row-span-|self-|order-|m[trblxy]?-)/.test(clase));
  const interiores = clases.filter((clase) => !exteriores.includes(clase));
  return {
    exterior: ['campo-texto', ...exteriores].join(' '),
    interior: [...interiores, 'w-full'].join(' '),
  };
}

export const TextoInput = forwardRef<HTMLInputElement, TextoInputProps>((props, ref) => {
  const admite = admiteContador(props.type);
  const visible = admite && !props.readOnly && !props.disabled;
  const contador = useContador(props, limiteTexto(props), visible);
  if (!admite) return <input {...props} ref={ref} />;

  const clases = distribuirClases(props.className);
  return (
    <span className={clases.exterior}>
      <input {...props} className={clases.interior} maxLength={contador.maximo} aria-describedby={contador.descritoPor}
        ref={(elemento) => { contador.nodo.current = elemento; asignarRef(ref, elemento); }}
        onChange={(event) => { if (props.value == null) contador.setLongitudLocal(event.currentTarget.value.length); props.onChange?.(event); }} />
      {visible && <Contador {...contador} />}
    </span>
  );
});
TextoInput.displayName = 'TextoInput';

export const TextoArea = forwardRef<HTMLTextAreaElement, TextoAreaProps>((props, ref) => {
  const visible = !props.readOnly && !props.disabled;
  const contador = useContador(props, limiteTexto(props, true), visible);

  const clases = distribuirClases(props.className);
  return (
    <span className={clases.exterior}>
      <textarea {...props} className={clases.interior} maxLength={contador.maximo} aria-describedby={contador.descritoPor}
        ref={(elemento) => { contador.nodo.current = elemento; asignarRef(ref, elemento); }}
        onChange={(event) => { if (props.value == null) contador.setLongitudLocal(event.currentTarget.value.length); props.onChange?.(event); }} />
      {visible && <Contador {...contador} siempre />}
    </span>
  );
});
TextoArea.displayName = 'TextoArea';
