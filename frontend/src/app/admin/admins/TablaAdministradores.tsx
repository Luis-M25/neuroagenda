import { Pencil, Trash2 } from 'lucide-react';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { cn } from '@/lib/utils';
import type { Admin } from '@/types/admin';
import { AccionesCuenta } from '../components/AccionesCuenta';
import { nombreVisible } from '@/lib/nombres-persona';

const ETIQUETAS = { ADMIN: 'Administrador', PERSONALIZADO: 'Admisión (personalizado)' } as const;

export function TablaAdministradores({ admins, onEditar, onEliminar, onCambioCuenta }: {
  admins: Admin[];
  onEditar: (admin: Admin) => void;
  onEliminar: (admin: Admin) => void;
  onCambioCuenta: (id: string, activo: boolean) => void;
}) {
  return (
    <div className="rounded-xl border border-neutral-100 bg-white">
      <table className="responsive-list-table w-full text-sm" role="table" aria-label="Administradores">
        <thead role="rowgroup">
          <tr role="row" className="border-b bg-neutral-50 text-left text-neutral-600">
            {['Nombre', 'Correo electrónico', 'Rol', 'Teléfono', 'Acceso', 'Acciones'].map((label) => (
              <th key={label} scope="col" className="p-4 font-medium">{label}</th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {admins.map((admin) => {
            const { administracion, email } = admin;
            const nombre = nombreVisible({
              nombres: administracion?.nombres || admin.nombres,
              apellidos: administracion?.apellidos || admin.apellidos,
            });
            const principal = admin.rol === 'ADMISION_PRINCIPAL';
            // Las cuentas con acceso total no se desactivan ni se les restablece la contraseña desde aquí.
            const cuenta = admin.acceso === 'ADMIN' ? { ...admin, rol: 'ADMIN' } : admin;
            const etiqueta = principal ? 'Administrador principal'
              : ETIQUETAS[admin.acceso as keyof typeof ETIQUETAS] ?? 'Admisión';
            return (
              <tr key={admin.id} role="row" className="border-b last:border-0 hover:bg-neutral-50">
                <td role="cell" data-label="Nombre" data-wide="" className="p-3 font-medium text-neutral-900">{nombre || 'Sin nombre registrado'}</td>
                <td role="cell" data-label="Correo" data-wide="" className="break-all p-3">{email}</td>
                <td role="cell" data-label="Rol" className="p-3">
                  <span className={cn('rounded-full px-2 py-1 text-xs font-medium',
                    principal || admin.acceso === 'ADMIN' ? 'bg-purple-100 text-purple-800' : 'bg-info-100 text-info-800')}>
                    {etiqueta}
                  </span>
                </td>
                <td role="cell" data-label="Teléfono" className="p-3">{administracion?.telefono || admin.telefono || '—'}</td>
                <td role="cell" data-label="Acceso" className={cn('p-3 font-medium', admin.activo === false ? 'text-danger-700' : 'text-success-800')}>
                  {admin.activo === false ? 'Cuenta desactivada' : 'Cuenta activa'}
                </td>
                <td role="cell" data-wide="" className="p-3">
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button type="button" onClick={() => onEditar(admin)} className="rounded-lg p-2 text-primary-700 hover:bg-primary-50"
                      aria-label={`Editar a ${nombre || email}`}><Pencil size={16} /></button>
                    <button type="button" onClick={() => onEliminar(admin)} disabled={principal}
                      className="rounded-lg p-2 text-danger-700 hover:bg-danger-50 disabled:cursor-not-allowed disabled:opacity-30"
                      aria-label={`Eliminar a ${nombre || email}`}><Trash2 size={16} /></button>
                    <AccionesCuenta cuenta={cuenta} nombre={nombre || email} onCambio={onCambioCuenta} />
                    <BotonRegistro entidad="Administracion" id={admin.id} titulo={`cuenta ${email}`} datos={admin} />
                  </div>
                </td>
              </tr>
            );
          })}
          {admins.length === 0 && <tr role="row"><td role="cell" data-wide="" colSpan={6} className="p-8 text-center text-neutral-600">No hay administradores</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
