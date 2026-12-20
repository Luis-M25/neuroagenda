import { useEffect, useId } from 'react';
import Link from 'next/link';
import { useCarga } from '@/hooks/useCarga';
import { adminsApi } from '@/lib/api-client';
import { ROUTES } from '@/lib/routes';
import { cn } from '@/lib/utils';
import type { AccesoCuenta, PermisoDeCuenta } from '@/types/admin';

const TIPOS: Record<Exclude<AccesoCuenta, 'PRINCIPAL'>, { titulo: string; detalle: string }> = {
  ADMISION: { titulo: 'Admisión', detalle: 'Personal de admisión. Solo puede hacer lo que indica la lista de abajo.' },
  ADMIN: { titulo: 'Administrador (acceso total)', detalle: 'Todo el sistema, incluidas las cuentas, los permisos y la configuración.' },
  PERSONALIZADO: { titulo: 'Permisos personalizados', detalle: 'Los que la cuenta ya tiene. Si elige otra opción, se reemplazan.' },
};

interface Props {
  /** Cuenta en edición; sin valor en un alta. */
  cuentaId?: string;
  /** Acceso que la cuenta tiene hoy (`ADMISION` en un alta). */
  actual: AccesoCuenta;
  valor: AccesoCuenta;
  onCambio: (valor: AccesoCuenta) => void;
}

/** «¿Qué podrá hacer esta cuenta?»: elegir el tipo de acceso y ver sus permisos sin salir del formulario. */
export function SeccionAcceso({ cuentaId, actual, valor, onCambio }: Props) {
  const nombre = useId();
  const { datos, cargando, error, recargar } = useCarga(
    `acceso-cuenta:${cuentaId ?? 'alta'}`,
    () => adminsApi.getAcceso(cuentaId),
  );

  // Al volver de la pestaña del editor de roles, la lista se pone al día.
  useEffect(() => {
    window.addEventListener('focus', recargar);
    return () => window.removeEventListener('focus', recargar);
  }, [recargar]);

  const opcion = datos?.opciones.find(({ clave }) => clave === valor);
  const permisos = opcion?.permisos ?? (valor === 'PRINCIPAL'
    ? datos?.opciones.find(({ accesoTotal }) => accesoTotal)?.permisos
    : datos?.actual?.permisos);
  const accesoTotal = valor === 'ADMIN' || valor === 'PRINCIPAL';
  const tipos: Array<keyof typeof TIPOS> = actual === 'PERSONALIZADO' ? ['PERSONALIZADO', 'ADMISION', 'ADMIN'] : ['ADMISION', 'ADMIN'];

  return (
    <fieldset className="min-w-0 space-y-3 border-t pt-4">
      <legend className="float-left w-full font-semibold text-neutral-900">¿Qué podrá hacer esta cuenta?</legend>

      {actual === 'PRINCIPAL' ? (
        <p className="clear-both text-sm font-medium text-neutral-800">Administrador principal (acceso total)</p>
      ) : (
        <div className="clear-both grid grid-cols-1 gap-2 md:grid-cols-2">
          {tipos.map((tipo) => (
            <label key={tipo} className={cn('flex items-start gap-2 rounded-lg border p-3',
              valor === tipo ? 'border-primary-500 bg-primary-50' : 'border-neutral-200',
              datos && !datos.bloqueo ? 'cursor-pointer' : 'opacity-70')}>
              <input type="radio" name={nombre} value={tipo} checked={valor === tipo} onChange={() => onCambio(tipo)}
                disabled={!datos || !!datos.bloqueo} className="mt-1" aria-describedby={`${nombre}-${tipo}`} aria-label={TIPOS[tipo].titulo} />
              <span>
                <span className="block text-sm font-medium text-neutral-900">{TIPOS[tipo].titulo}</span>
                <span id={`${nombre}-${tipo}`} className="block text-xs text-neutral-600">{TIPOS[tipo].detalle}</span>
              </span>
            </label>
          ))}
        </div>
      )}

      {datos?.bloqueo && <p className="text-sm text-neutral-600">{datos.bloqueo}</p>}
      {valor === 'ADMIN' && !datos?.bloqueo && (
        <p className="rounded-lg bg-warning-100 px-3 py-2 text-sm text-warning-800">
          Con acceso total, la cuenta no se puede desactivar ni se le puede restablecer la contraseña desde la lista
          mientras no vuelva a Admisión.
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-danger-700">
          No se pudieron cargar los permisos: {error.message}{' '}
          <button type="button" onClick={recargar} className="font-medium underline">Reintentar</button>
        </p>
      )}
      {!datos && cargando && <p role="status" className="text-sm text-neutral-600">Cargando permisos…</p>}

      {permisos && (accesoTotal ? (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium text-neutral-800">
            Puede usar todas las funciones ({permisos.length}). Ver la lista
          </summary>
          <ListaPermisos permisos={permisos} />
        </details>
      ) : (
        <div>
          <p className="text-sm font-medium text-neutral-800">
            {permisos.length ? `Esta cuenta podrá (${permisos.length}):` : 'Esta cuenta no tiene ningún permiso.'}
          </p>
          <ListaPermisos permisos={permisos} />
        </div>
      ))}

      {datos?.puedeEditarRoles && valor === 'ADMISION' && (
        <p className="text-xs text-neutral-600">
          <Link href={ROUTES.admin.permisos} target="_blank" rel="noopener" className="font-medium text-primary-700 underline">
            Cambiar lo que incluye Admisión (se abre en otra pestaña)
          </Link>
          . Afecta a todas las cuentas de Admisión; lo escrito aquí no se pierde.
        </p>
      )}
    </fieldset>
  );
}

function ListaPermisos({ permisos }: { permisos: PermisoDeCuenta[] }) {
  const grupos = new Map<string, PermisoDeCuenta[]>();
  for (const permiso of permisos) {
    const categoria = permiso.categoria ?? 'Otros';
    grupos.set(categoria, [...(grupos.get(categoria) ?? []), permiso]);
  }
  return (
    <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
      {[...grupos].map(([categoria, lista]) => (
        <section key={categoria} aria-label={categoria} className="rounded-lg bg-neutral-50 p-3">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-neutral-600">{categoria}</h4>
          <ul className="mt-1 list-disc pl-4 text-sm text-neutral-800">
            {lista.map((permiso) => <li key={permiso.clave}>{permiso.nombre}</li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}
