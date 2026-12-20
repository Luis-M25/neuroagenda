'use client';

import { useEffect, useId, useImperativeHandle, useRef, useState, type ComponentProps, type RefObject } from 'react';
import { admiteContador, limiteTexto } from './limites-texto';

type TextoInputProps = ComponentProps<'input'>;
type TextoAreaProps = ComponentProps<'textarea'>;
type Control = HTMLInputElement | HTMLTextAreaElement;

function useContador(props: TextoInputProps | TextoAreaProps, nodo: RefObject<Control | null>, visible: boolean) {
  const id = useId();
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
  }, [controlado, nodo, visible]);
  return { id, longitud, descritoPor, setLongitudLocal };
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

export function TextoInput(props: TextoInputProps) {
  return admiteContador(props.type) ? <EntradaConContador {...props} /> : <input {...props} />;
}

function EntradaConContador({ ref, ...props }: TextoInputProps) {
  const visible = !props.readOnly && !props.disabled;
  const controlRef = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => controlRef.current!, []);
  const { id, longitud, descritoPor, setLongitudLocal } = useContador(props, controlRef, visible);

  const maximo = limiteTexto(props);
  const clases = distribuirClases(props.className);
  return (
    <span className={clases.exterior}>
      <input {...props} className={clases.interior} maxLength={maximo} aria-describedby={descritoPor}
        ref={controlRef}
        onChange={(event) => { if (props.value == null) setLongitudLocal(event.currentTarget.value.length); props.onChange?.(event); }} />
      {visible && <Contador id={id} longitud={longitud} maximo={maximo} />}
    </span>
  );
}

export function TextoArea({ ref, ...props }: TextoAreaProps) {
  const visible = !props.readOnly && !props.disabled;
  const controlRef = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(ref, () => controlRef.current!, []);
  const { id, longitud, descritoPor, setLongitudLocal } = useContador(props, controlRef, visible);

  const maximo = limiteTexto(props, true);
  const clases = distribuirClases(props.className);
  return (
    <span className={clases.exterior}>
      <textarea {...props} className={clases.interior} maxLength={maximo} aria-describedby={descritoPor}
        ref={controlRef}
        onChange={(event) => { if (props.value == null) setLongitudLocal(event.currentTarget.value.length); props.onChange?.(event); }} />
      {visible && <Contador id={id} longitud={longitud} maximo={maximo} siempre />}
    </span>
  );
}
