'use client';

import { useMemo, useState } from 'react';
import { BotonRegistro } from '@/components/auditoria/BotonRegistro';
import { toast } from 'sonner';
import { permisosApi } from '@/lib/api-client';
import type { PermisoSummary, RolDetalle, RolResumen } from '@/lib/api/permisos.api';
import { useCarga } from '@/hooks/useCarga';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/ui/page-header';
import { cn } from '@/lib/utils';

const activeRoleClass = 'border-primary-300 bg-primary-50 text-primary-900';
const idleRoleClass = 'border-transparent text-neutral-700 hover:bg-neutral-50';

function mismoConjunto(a: Set<string>, b: string[]) {
  return a.size === b.length && b.every((id) => a.has(id));
}

export default function PermisosPage() {
  const { datos: catalogo, cargando: loadingCatalogo, error: errorCatalogo } = useCarga(
    'permisos-catalogo',
    () => Promise.all([permisosApi.listar(), permisosApi.roles()])
      .then(([permisos, roles]) => ({
        permisos: Array.isArray(permisos) ? permisos : [],
        roles: Array.isArray(roles) ? roles : [],
      })),
  );
  const [selectedIdState, setSelectedIdState] = useState<string | null>(null);
  const [detalleGuardado, setDetalleGuardado] = useState<RolDetalle | null>(null);
  const [seleccionados, setSeleccionados] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  const permisos = useMemo<PermisoSummary[]>(() => catalogo?.permisos ?? [], [catalogo]);
  const roles: RolResumen[] = catalogo?.roles ?? [];
  const selectedId = selectedIdState ?? roles[0]?.id ?? null;

  const detalleCarga = useCarga<RolDetalle>(
    selectedId,
    () => permisosApi.obtenerRol(selectedId!),
    { alCargar: (rol) => setSeleccionados(new Set(rol.permisos.map(({ id }) => id))) },
  );
  const detalle = detalleGuardado?.id === selectedId ? detalleGuardado : detalleCarga.datos;

  const grouped = useMemo(() => {
    const acc: Record<string, PermisoSummary[]> = {};
    for (const permiso of permisos) {
      const categoria = permiso.categoria ?? 'Otros';
      (acc[categoria] ??= []).push(permiso);
    }
    return acc;
  }, [permisos]);

  const dirty = detalle ? !mismoConjunto(seleccionados, detalle.permisos.map(({ id }) => id)) : false;
  const error = errorCatalogo?.message ?? detalleCarga.error?.message ?? null;

  const seleccionarRol = (id: string) => {
    if (id === selectedId) return;
    setSelectedIdState(id);
    setDetalleGuardado(null);
  };

  const toggle = (id: string) => {
    if (!detalle?.editable) return;
    setSeleccionados((prev) => {
      const siguiente = new Set(prev);
      if (siguiente.has(id)) siguiente.delete(id);
      else siguiente.add(id);
      return siguiente;
    });
  };

  const descartar = () => {
    setSeleccionados(new Set(detalle?.permisos.map(({ id }) => id) ?? []));
  };

  const guardar = async () => {
    if (!detalle?.editable || !dirty || saving) return;
    setSaving(true);
    try {
      const actualizado = await permisosApi.actualizarRol(detalle.id, [...seleccionados]);
      setDetalleGuardado(actualizado);
      setSeleccionados(new Set(actualizado.permisos.map(({ id }) => id)));
      toast.success(`Permisos de ${actualizado.nombre} actualizados`);
    } catch (e: any) {
      toast.error(e?.message ?? 'No se pudieron guardar los permisos');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Permisos por rol"
        description="Configure qué acciones puede realizar cada rol del sistema. Los cambios aplican a todas las cuentas con ese rol."
      />

      {error && (
        <Card className="border-danger-300 bg-danger-50 p-3">
          <p role="alert" className="text-sm text-danger-700">{error}</p>
        </Card>
      )}

      {loadingCatalogo ? (
        <Card className="p-8 text-center text-neutral-500">Cargando roles y permisos...</Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
          <Card className="p-2">
            <h2 className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
              Roles
            </h2>
            <ul className="space-y-1">
              {roles.map((rol) => (
                <li key={rol.id}>
                  <button
                    type="button"
                    onClick={() => seleccionarRol(rol.id)}
                    aria-pressed={selectedId === rol.id}
                    className={cn(
                      'w-full rounded-lg border px-3 py-2.5 text-left transition-colors',
                      selectedId === rol.id ? activeRoleClass : idleRoleClass,
                    )}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium">{rol.nombre}</span>
                      {!rol.editable && <Badge variant="purple" size="sm">Total</Badge>}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-neutral-500">{rol.clave}</span>
                  </button>
                </li>
              ))}
              {roles.length === 0 && (
                <li className="px-3 py-4 text-sm text-neutral-500">No hay roles activos.</li>
              )}
            </ul>
          </Card>

          <Card className="p-5">
            {detalleCarga.cargando && !detalleGuardado ? (
              <p className="py-10 text-center text-sm text-neutral-500">Cargando permisos del rol...</p>
            ) : !detalle ? (
              <p className="py-10 text-center text-sm text-neutral-500">Seleccione un rol para revisar sus permisos.</p>
            ) : (
              <div className="space-y-5">
                <div className="border-b border-neutral-100 pb-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-neutral-900">{detalle.nombre}</h2>
                    <BotonRegistro entidad="Rol" id={detalle.id} titulo={`rol ${detalle.nombre}`} datos={detalle} />
                    <Badge variant={detalle.editable ? 'info' : 'purple'}>
                      {detalle.editable ? `${seleccionados.size} permisos` : 'Acceso total'}
                    </Badge>
                  </div>
                  {detalle.descripcion && (
                    <p className="mt-1 text-sm text-neutral-600">{detalle.descripcion}</p>
                  )}
                  {!detalle.editable && (
                    <p className="mt-3 rounded-lg bg-neutral-50 px-3 py-2 text-sm text-neutral-600">
                      Este rol conserva acceso total al sistema y no se puede editar.
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  {Object.entries(grouped).map(([categoria, lista]) => (
                    <fieldset key={categoria} className="rounded-lg border border-neutral-100 p-4">
                      <legend className="px-1 text-sm font-semibold text-neutral-800">{categoria}</legend>
                      <div className="mt-2 space-y-2">
                        {lista.map((permiso) => (
                          <label
                            key={permiso.id}
                            className={cn(
                              'flex items-start gap-2.5 rounded-md p-1.5',
                              detalle.editable ? 'cursor-pointer hover:bg-neutral-50' : 'opacity-70',
                            )}
                          >
                            <input
                              type="checkbox"
                              checked={seleccionados.has(permiso.id)}
                              disabled={!detalle.editable || saving}
                              onChange={() => toggle(permiso.id)}
                              className="mt-0.5 h-4 w-4 rounded border-neutral-300 text-primary-700 focus:ring-primary-500"
                            />
                            <span className="min-w-0">
                              <span className="block text-sm font-medium text-neutral-800">{permiso.nombre}</span>
                              <span className="block text-xs text-neutral-500">{permiso.clave}</span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  ))}
                </div>

                {detalle.editable && (
                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-neutral-100 pt-4">
                    <Button variant="outline" onClick={descartar} disabled={!dirty || saving}>
                      Descartar cambios
                    </Button>
                    <Button onClick={guardar} disabled={!dirty} loading={saving}>
                      Guardar cambios
                    </Button>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
