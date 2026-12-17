import { etiquetaCodigo, etiquetaRol } from '@/lib/etiquetas-auditoria';
import type { EventoAuditoria } from '@/types/auditoria';
import { BotonRegistro } from './BotonRegistro';
import { autorDe } from './EventoRegistro';
import { etiquetaAccion, fechaHora, nombreDeSujeto } from './formato';

/** Acciones que no recaen sobre un registro concreto: no tienen historial propio. */
const SIN_HISTORIAL = ['Reporte', 'RefreshToken', 'Notificacion', 'PlantillaModulosHCE', 'EspecialidadModuloHCE'];
const COLUMNAS = ['Fecha y hora', 'Quién', 'Rol', 'Qué hizo', 'Registro', 'Sobre quién', 'Motivo'];

/** Lista de cambios. Los textos se ajustan a la celda: nunca se cortan. */
export function TablaRegistros({ eventos, vacio }: { eventos: EventoAuditoria[]; vacio: string }) {
  if (!eventos.length) return <p className="p-8 text-center text-neutral-600">{vacio}</p>;
  return (
    <div className="overflow-x-auto">
      <table aria-label="Registro de cambios" className="w-full text-left text-sm">
        <thead className="border-b border-neutral-200 bg-neutral-50 text-neutral-700">
          <tr>
            {COLUMNAS.map((columna) => <th key={columna} scope="col" className="p-3 font-medium">{columna}</th>)}
            <th scope="col" className="p-3 font-medium">Ver</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-100">
          {eventos.map((evento) => (
            <tr key={evento.id} className="align-top hover:bg-neutral-50">
              <td className="p-3 text-neutral-700"><time dateTime={evento.fecha}>{fechaHora(evento.fecha)}</time></td>
              <td className="p-3 wrap-anywhere">{evento.quien?.nombre && <span className="block font-medium">{nombreDeSujeto(evento.quien.nombre)}</span>}{evento.quien?.correo ?? 'Sistema o cuenta eliminada'}</td>
              <td className="p-3">{evento.quien?.rol ? etiquetaRol(evento.quien.rol) : '—'}</td>
              <td className="p-3 font-medium">{etiquetaAccion(evento.accion)}</td>
              <td className="p-3">{etiquetaCodigo(evento.entidad)}</td>
              <td className="p-3 wrap-anywhere">{evento.sobre.map((sujeto) => <span key={sujeto.id || sujeto.nombre} className="block">{nombreDeSujeto(sujeto.nombre)}</span>)}</td>
              <td className="p-3 whitespace-pre-wrap wrap-anywhere">{evento.motivo ?? '—'}</td>
              <td className="p-3">
                <BotonRegistro entidad={SIN_HISTORIAL.includes(evento.entidad) ? undefined : evento.entidad} id={evento.entidadId}
                  titulo={`${etiquetaAccion(evento.accion)} del ${fechaHora(evento.fecha)}`}
                  datos={{
                    fechaDelCambio: evento.fecha, quien: autorDe(evento), queHizo: etiquetaAccion(evento.accion),
                    sobreQuien: evento.sobre.map((sujeto) => nombreDeSujeto(sujeto.nombre)), motivoDelCambio: evento.motivo,
                    antesDelCambio: evento.antes, despuesDelCambio: evento.despues, detalleDelCambio: evento.detalle,
                  }} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
