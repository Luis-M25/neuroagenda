import { etiquetaRol } from '@/lib/etiquetas-auditoria';
import type { EventoAuditoria } from '@/types/auditoria';
import { etiquetaAccion, fechaHora, nombreDeSujeto } from './formato';
import { Dato, ListaDatos } from './ListaDatos';

export function autorDe({ quien }: EventoAuditoria) {
  if (!quien) return 'Sistema o cuenta eliminada';
  return [quien.nombre && nombreDeSujeto(quien.nombre), quien.correo, quien.rol && etiquetaRol(quien.rol)].filter(Boolean).join(' · ');
}

/** Un cambio, en filas: cuándo, quién, qué hizo y el antes y después. */
export function EventoRegistro({ evento }: { evento: EventoAuditoria }) {
  return (
    <dl className="rounded-lg border border-neutral-200 p-3">
      <Dato etiqueta="Fecha y hora"><time dateTime={evento.fecha}>{fechaHora(evento.fecha)}</time></Dato>
      <Dato etiqueta="Quién">{autorDe(evento)}</Dato>
      <Dato etiqueta="Qué hizo">{etiquetaAccion(evento.accion)}</Dato>
      {!!evento.sobre.length && <Dato etiqueta="Sobre quién">{evento.sobre.map((sujeto) => nombreDeSujeto(sujeto.nombre)).join('\n')}</Dato>}
      {evento.motivo && <Dato etiqueta="Motivo">{evento.motivo}</Dato>}
      {evento.antes && <Dato etiqueta="Antes"><ListaDatos datos={evento.antes} conAutoria /></Dato>}
      {evento.despues && <Dato etiqueta="Después"><ListaDatos datos={evento.despues} conAutoria /></Dato>}
      {evento.detalle && <Dato etiqueta="Detalle"><ListaDatos datos={evento.detalle} conAutoria /></Dato>}
      {evento.restringido && <Dato etiqueta="Contenido">El contenido clínico está restringido para su perfil.</Dato>}
    </dl>
  );
}
