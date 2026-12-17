import Image from 'next/image';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import Link from 'next/link';
import { Eye, Pencil, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Especialista } from '@/types/especialista';
import { cn } from '@/lib/utils';
import { accionTabla, enlaceAccionTabla } from '../../components/MasAccionesTabla';
import { AccionesCuenta } from '../../components/AccionesCuenta';
import { nombreVisible } from '@/lib/nombres-persona';

type PerfilEspecialista = Partial<Pick<Especialista, 'nombres' | 'apellidos' | 'especialidad' | 'estado' | 'sede' | 'consultorioPredeterminado'>> & {
  primerNombre?: string;
  segundoNombre?: string;
  primerApellido?: string;
  segundoApellido?: string;
  numeroIdentificacion?: string;
  subEspecialidad?: string;
  fotoUrl?: string;
};

interface RegistroEspecialista {
  id: string;
  email?: string;
  activo?: boolean;
  especialista?: PerfilEspecialista;
}

interface TablaEspecialistasProps {
  items: RegistroEspecialista[];
  onEditar: (item: RegistroEspecialista) => void;
  onCambiarEstado: (item: RegistroEspecialista) => void;
  onCambioCuenta: (id: string, activo: boolean) => void;
}

const estados = {
  HABILITADO: { etiqueta: 'Habilitado', color: 'bg-success-100 text-success-700' },
  DESHABILITADO: { etiqueta: 'Deshabilitado', color: 'bg-danger-100 text-danger-700' },
  SUSPENDIDO_TEMPORAL: { etiqueta: 'Suspendido', color: 'bg-warning-100 text-warning-800' },
};

export function TablaEspecialistas({ items, onEditar, onCambiarEstado, onCambioCuenta }: TablaEspecialistasProps) {
  return (
    <section aria-label="Resultados de especialistas" className="rounded-xl border border-neutral-200 bg-white shadow-sm">
      <table className="responsive-list-table w-full text-sm" role="table" aria-label="Especialistas">
        <colgroup>
          <col className="w-[25%]" />
          <col className="w-[22%]" />
          <col className="w-[17%]" />
          <col className="w-[14%]" />
          <col className="w-[22%]" />
        </colgroup>
        <thead role="rowgroup">
          <tr role="row" className="border-b border-neutral-200 bg-neutral-50 text-left text-neutral-900">
            {['Especialista', 'Especialidad', 'Sede / consultorio', 'Estado', 'Acciones'].map((columna) => (
              <th key={columna} scope="col" className="px-3 py-2 text-xs font-semibold first:rounded-tl-xl last:rounded-tr-xl last:text-right">{columna}</th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {items.map((item) => {
            const esp = item.especialista ?? {};
            const nombre = nombreVisible(esp);
            const estado = estados[esp.estado ?? 'HABILITADO'] ?? estados.HABILITADO;
            const detalle = `/admin/especialistas/${item.id}`;
            return (
              <tr key={item.id} role="row" className="border-b border-neutral-100 last:border-0 hover:bg-neutral-50">
                <td role="cell" data-label="Especialista" data-wide="" className="px-3 py-1.5">
                  <div className="flex items-center gap-2">
                    {esp.fotoUrl ? (
                      <Image src={esp.fotoUrl} alt="" width={32} height={32} className="size-8 shrink-0 rounded-full object-cover ring-1 ring-neutral-100" />
                    ) : (
                      <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-50 text-primary-800"><User size={16} /></span>
                    )}
                    <div className="min-w-0">
                      <Link href={detalle} className="font-medium text-neutral-900 hover:underline">{nombre || 'Sin nombre'}</Link>
                      {esp.numeroIdentificacion && <p className="text-xs tabular-nums text-neutral-700">{esp.numeroIdentificacion}</p>}
                    </div>
                  </div>
                </td>
                <td role="cell" data-label="Especialidad" className="px-3 py-1.5 text-neutral-800">
                  {esp.especialidad || '—'}
                  {esp.subEspecialidad && <p className="text-xs text-neutral-700">{esp.subEspecialidad}</p>}
                </td>
                <td role="cell" data-label="Sede / consultorio" className="px-3 py-1.5 text-neutral-800">
                  {esp.sede || '—'}
                  {esp.consultorioPredeterminado && <p className="text-xs text-neutral-700">{esp.consultorioPredeterminado}</p>}
                </td>
                <td role="cell" data-label="Estado" className="px-3 py-1.5">
                  <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', estado.color)}>{estado.etiqueta}</span>
                  {item.activo === false && <p className="mt-1 text-xs font-medium text-danger-700">Cuenta desactivada</p>}
                </td>
                <td role="cell" data-wide="" className="px-3 py-1.5">
                  <div className="flex flex-wrap items-center justify-end gap-1">
                    <Link href={detalle} className={enlaceAccionTabla}><Eye size={13} aria-hidden="true" /> Ver</Link>
                    <Button type="button" variant="outline" size="sm" icon={<Pencil size={13} aria-hidden="true" />} className={accionTabla}
                      onClick={() => onEditar(item)}>Editar</Button>
                    <AccionesCuenta cuenta={item} nombre={nombre || item.email || 'especialista'} onCambio={onCambioCuenta}
                      opciones={[{ etiqueta: 'Cambiar estado de agenda', onClick: () => onCambiarEstado(item) }]} />
                      <BotonRegistro entidad="Especialista" id={item.id} titulo={`especialista ${nombre}`} datos={esp} />
                  </div>
                </td>
              </tr>
            );
          })}
          {items.length === 0 && (
            <tr role="row"><td role="cell" data-wide="" colSpan={5} className="p-4 text-center text-neutral-700">No se encontraron especialistas con los criterios seleccionados</td></tr>
          )}
        </tbody>
      </table>
    </section>
  );
}
